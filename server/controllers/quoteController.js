const mongoose = require('mongoose');
const Quote = require('../models/Quote');
const Product = require('../models/Product');
const { serializeQuote } = require('../utils/quoteSerializer');

function clientMessageFromBody(body) {
  const b = body || {};
  return [b.message, b.clientMessage, b.client_message].find((x) => x !== undefined && x !== null) ?? '';
}

async function buildQuoteItemsFromPayload(items) {
  const ids = items.map((i) => i.productId || i.product_id).filter(Boolean);
  const uniqueStr = [...new Set(ids.map((id) => String(id)))];
  const objectIds = uniqueStr.map((id) => new mongoose.Types.ObjectId(id));
  const products = await Product.find({ _id: { $in: objectIds } });
  const map = Object.fromEntries(products.map((p) => [p._id.toString(), p]));
  if (products.length !== uniqueStr.length) {
    return { error: 'Uno o más productos no existen.' };
  }

  const built = [];
  let totalAmount = 0;
  let totalEstimatedProfit = 0;

  for (const row of items) {
    const pid = row.productId || row.product_id;
    if (!pid) {
      return { error: 'Cada ítem debe incluir productId.' };
    }
    const product = map[String(pid)];
    if (!product) {
      return { error: `Producto no encontrado: ${pid}` };
    }
    const quantity = Number(row.quantity ?? row.qty) || 0;
    if (quantity < 1) {
      return { error: `Cantidad inválida para "${product.name}".` };
    }
    const subtotal = product.publicPrice * quantity;
    const profit = (product.publicPrice - product.purchasePrice) * quantity;
    totalAmount += subtotal;
    totalEstimatedProfit += profit;
    built.push({
      productId: product._id,
      quantity,
      name: product.name,
      publicPrice: product.publicPrice,
      purchasePrice: product.purchasePrice,
      subtotal,
    });
  }
  return { items: built, totalAmount, totalEstimatedProfit };
}

const createQuote = async (req, res, next) => {
  try {
    const rawItems = req.body?.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Debe enviar items: [{ productId, quantity }].',
      });
    }
    const built = await buildQuoteItemsFromPayload(rawItems);
    if (built.error) {
      return res.status(400).json({ success: false, message: built.error });
    }

    const message = String(clientMessageFromBody(req.body) || '');

    const quote = await Quote.create({
      userId: req.user._id,
      items: built.items,
      message,
      totalAmount: built.totalAmount,
      totalEstimatedProfit: built.totalEstimatedProfit,
      status: 'pending',
    });

    const populated = await Quote.findById(quote._id).populate('userId', 'name email phone');
    res.status(201).json({
      success: true,
      message: 'Cotización creada.',
      data: serializeQuote(populated, { populateUser: true }),
    });
  } catch (e) {
    next(e);
  }
};

const listMine = async (req, res, next) => {
  try {
    const list = await Quote.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.status(200).json({
      success: true,
      data: list.map((q) => serializeQuote(q)),
    });
  } catch (e) {
    next(e);
  }
};

const listAllAdmin = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const list = await Quote.find(filter)
      .populate('userId', 'name email phone address')
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({
      success: true,
      count: list.length,
      data: list.map((q) => serializeQuote(q, { populateUser: true })),
    });
  } catch (e) {
    next(e);
  }
};

const getById = async (req, res, next) => {
  try {
    const quote = await Quote.findById(req.params.id).populate('userId', 'name email phone address');
    if (!quote) {
      return res.status(404).json({ success: false, message: 'Cotización no encontrada.' });
    }
    const owner = String(quote.userId._id || quote.userId) === String(req.user._id);
    if (!owner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'No autorizado.' });
    }
    res.status(200).json({ success: true, data: serializeQuote(quote, { populateUser: true }) });
  } catch (e) {
    next(e);
  }
};

const patchAdmin = async (req, res, next) => {
  try {
    const quote = await Quote.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ success: false, message: 'Cotización no encontrada.' });
    }
    const body = req.body || {};
    if (body.status !== undefined) quote.status = body.status;
    if (body.adminNotes !== undefined) quote.adminNotes = body.adminNotes;
    if (body.admin_notes !== undefined && body.adminNotes === undefined) quote.adminNotes = body.admin_notes;
    if (body.offerMessage !== undefined) quote.offerMessage = body.offerMessage;
    if (body.offer_message !== undefined && body.offerMessage === undefined) quote.offerMessage = body.offer_message;
    await quote.save();
    const populated = await Quote.findById(quote._id).populate('userId', 'name email phone');
    res.status(200).json({
      success: true,
      message: 'Cotización actualizada.',
      data: serializeQuote(populated, { populateUser: true }),
    });
  } catch (e) {
    if (e.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: e.message });
    }
    next(e);
  }
};

const acceptQuote = async (req, res, next) => {
  try {
    const quote = await Quote.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ success: false, message: 'Cotización no encontrada.' });
    }
    if (String(quote.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'No autorizado.' });
    }
    if (quote.status !== 'offered') {
      return res.status(400).json({
        success: false,
        message: 'Solo puede aceptar una cotización en estado offered.',
      });
    }
    quote.status = 'accepted';
    await quote.save();
    const populated = await Quote.findById(quote._id).populate('userId', 'name email phone');
    res.status(200).json({
      success: true,
      message: 'Cotización aceptada.',
      data: serializeQuote(populated, { populateUser: true }),
    });
  } catch (e) {
    next(e);
  }
};

const rejectQuote = async (req, res, next) => {
  try {
    const quote = await Quote.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ success: false, message: 'Cotización no encontrada.' });
    }
    if (String(quote.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'No autorizado.' });
    }
    if (quote.status !== 'offered') {
      return res.status(400).json({
        success: false,
        message: 'Solo puede rechazar una cotización en estado offered.',
      });
    }
    quote.status = 'rejected';
    await quote.save();
    const populated = await Quote.findById(quote._id).populate('userId', 'name email phone');
    res.status(200).json({
      success: true,
      message: 'Cotización rechazada.',
      data: serializeQuote(populated, { populateUser: true }),
    });
  } catch (e) {
    next(e);
  }
};

module.exports = {
  createQuote,
  listMine,
  listAllAdmin,
  getById,
  patchAdmin,
  acceptQuote,
  rejectQuote,
};

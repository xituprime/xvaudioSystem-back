const mongoose = require('mongoose');
const Quote = require('../models/Quote');
const Product = require('../models/Product');
const User = require('../models/User');
const { serializeQuote } = require('../utils/quoteSerializer');

const USER_POPULATE_SELECT = 'name email phone address role';

function populateQuoteUsers(query) {
  return query.populate('user', USER_POPULATE_SELECT).populate('userId', USER_POPULATE_SELECT);
}

function clientMessageFromBody(body) {
  const b = body || {};
  return [b.customerMessage, b.clientMessage, b.client_message, b.message].find(
    (x) => x !== undefined && x !== null
  );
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
    const unitPrice = product.publicPrice;
    const subtotal = unitPrice * quantity;
    const profit = (product.publicPrice - product.purchasePrice) * quantity;
    totalAmount += subtotal;
    totalEstimatedProfit += profit;
    built.push({
      productId: product._id,
      productName: product.name,
      quantity,
      unitPrice,
      subtotal,
      name: product.name,
      publicPrice: product.publicPrice,
      purchasePrice: product.purchasePrice,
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

    const msg = String(clientMessageFromBody(req.body) ?? '');

    const me = await User.findById(req.user._id).lean();
    const quote = await Quote.create({
      user: req.user._id,
      contactName: me?.name || '',
      contactEmail: me?.email || '',
      contactPhone: me?.phone || '',
      customerMessage: msg,
      message: msg,
      items: built.items,
      total: built.totalAmount,
      totalAmount: built.totalAmount,
      totalEstimatedProfit: built.totalEstimatedProfit,
      status: 'pending',
    });

    const populated = await populateQuoteUsers(Quote.findById(quote._id));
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
    const uid = req.user._id;
    const list = await populateQuoteUsers(
      Quote.find({
        $or: [{ user: uid }, { userId: uid }],
      }).sort({ createdAt: -1 })
    ).lean();

    res.status(200).json({
      success: true,
      data: list.map((q) => serializeQuote(q, { populateUser: true })),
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
    const list = await populateQuoteUsers(Quote.find(filter).sort({ createdAt: -1 })).lean();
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
    const quote = await populateQuoteUsers(Quote.findById(req.params.id));
    if (!quote) {
      return res.status(404).json({ success: false, message: 'Cotización no encontrada.' });
    }
    const uid = quote.user ?? quote.userId;
    const ownerRef = uid && typeof uid === 'object' && uid._id != null ? uid._id : uid;
    const owner = ownerRef != null && String(ownerRef) === String(req.user._id);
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
    if (body.admin_notes !== undefined && quote.adminNotes === undefined) quote.adminNotes = body.admin_notes;
    if (body.offerMessage !== undefined) quote.offerMessage = body.offerMessage;
    if (body.offer_message !== undefined && quote.offerMessage === undefined) quote.offerMessage = body.offer_message;
    if (body.contactName !== undefined) quote.contactName = body.contactName;
    if (body.contactEmail !== undefined) quote.contactEmail = body.contactEmail;
    if (body.contactPhone !== undefined) quote.contactPhone = body.contactPhone;
    if (body.customerMessage !== undefined) {
      quote.customerMessage = body.customerMessage;
      quote.message = body.customerMessage;
    }
    await quote.save();
    const populated = await populateQuoteUsers(Quote.findById(quote._id));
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
    const ref = quote.user || quote.userId;
    if (String(ref) !== String(req.user._id)) {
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
    const populated = await populateQuoteUsers(Quote.findById(quote._id));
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
    const ref = quote.user || quote.userId;
    if (String(ref) !== String(req.user._id)) {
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
    const populated = await populateQuoteUsers(Quote.findById(quote._id));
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

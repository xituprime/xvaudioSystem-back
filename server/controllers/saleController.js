const mongoose = require('mongoose');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const { generateAndUploadReceipt } = require('../utils/generateReceipt');
const { getZonedDayRange } = require('../utils/reportDates');

const getNextReceiptNumber = async () => {
  const count = await Sale.countDocuments();
  return `REC-${String(count + 1).padStart(6, '0')}`;
};

function normalizeRequestedItems(body) {
  const raw = body.items ?? body.products;
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.map((i) => ({
    productId: i.productId ?? i.product_id,
    quantity: Number(i.quantity ?? i.qty) || 0,
  }));
}

function resolveCustomerName(body) {
  const b = body || {};
  return (
    [b.customerName, b.buyerName, b.clientName, b.nombreCliente].find(
      (x) => x !== undefined && x !== null && String(x).trim() !== ''
    ) || ''
  );
}

function buildDayReportPayload({ sales, totalAmount, totalProfit, timezone, label }) {
  const count = sales.length;
  const summary = {
    totalAmount,
    totalProfit,
    totalSales: totalAmount,
    sales: count,
    total: totalAmount,
    totalVentas: totalAmount,
    ventasHoy: count,
    ganancia: totalProfit,
    gananciaDia: totalProfit,
    totalProfit,
    gananciaTotal: totalProfit,
  };
  return {
    success: true,
    count,
    summary,
    data: sales,
    report: summary,
    dia: summary,
    ventas: { count, total: totalAmount, profit: totalProfit },
    hoy: summary,
    meta: { timezone, dayLabel: label },
  };
}

function buildProfitsPayload({ totalAmount, totalProfit }) {
  const summary = {
    totalAmount,
    totalProfit,
    totalSales: totalAmount,
    ganancia: totalProfit,
    gananciaTotal: totalProfit,
    gananciaDia: totalProfit,
    totalProfit,
  };
  return {
    success: true,
    data: summary,
    summary,
    report: summary,
  };
}

const createSale = async (req, res, next) => {
  try {
    const requestedItems = normalizeRequestedItems(req.body);
    if (!requestedItems) {
      return res.status(400).json({
        success: false,
        message: 'Debe incluir al menos un producto (items o products con productId y quantity).',
      });
    }

    const productIds = requestedItems.map((i) => i.productId).filter(Boolean);
    if (productIds.length !== requestedItems.length) {
      return res.status(400).json({
        success: false,
        message: 'Cada ítem debe incluir productId (o product_id).',
      });
    }

    const uniqueIds = [...new Set(productIds.map((id) => String(id)))];
    const products = await Product.find({ _id: { $in: uniqueIds } });

    if (products.length !== uniqueIds.length) {
      return res.status(400).json({
        success: false,
        message: 'Uno o más productos no existen.',
      });
    }

    const productMap = Object.fromEntries(products.map((p) => [p._id.toString(), p]));
    const saleItems = [];
    let totalAmount = 0;
    let totalProfit = 0;

    for (const item of requestedItems) {
      const product = productMap[item.productId.toString() || item.productId];
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Producto no encontrado: ${item.productId}`,
        });
      }

      const quantity = Number(item.quantity) || 0;
      if (quantity < 1) {
        return res.status(400).json({
          success: false,
          message: `La cantidad debe ser al menos 1 para "${product.name}".`,
        });
      }

      if (product.stock < quantity) {
        return res.status(400).json({
          success: false,
          message: `Stock insuficiente para "${product.name}". Disponible: ${product.stock}.`,
        });
      }

      const publicPrice = product.publicPrice;
      const purchasePrice = product.purchasePrice;
      const subtotal = publicPrice * quantity;
      const profit = (publicPrice - purchasePrice) * quantity;

      saleItems.push({
        productId: product._id,
        name: product.name,
        quantity,
        publicPrice,
        purchasePrice,
        subtotal,
        profit,
      });

      totalAmount += subtotal;
      totalProfit += profit;
    }

    const receiptNumber = await getNextReceiptNumber();

    for (const item of requestedItems) {
      const product = productMap[item.productId.toString() || item.productId];
      const quantity = Number(item.quantity) || 0;
      await Product.findByIdAndUpdate(product._id, { $inc: { stock: -quantity } });
    }

    const adminName = req.user?.name || 'Admin';
    const customerName = String(resolveCustomerName(req.body)).trim();
    const date = new Date();

    const quoteRaw = req.body.quoteId ?? req.body.quote_id;
    let quoteId = null;
    if (quoteRaw && mongoose.Types.ObjectId.isValid(String(quoteRaw))) {
      quoteId = new mongoose.Types.ObjectId(String(quoteRaw));
    }

    let receiptUrl = '';
    try {
      receiptUrl = await generateAndUploadReceipt({
        receiptNumber,
        date,
        adminName,
        customerName,
        items: saleItems.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          publicPrice: i.publicPrice,
          subtotal: i.subtotal,
        })),
        totalAmount,
        totalProfit,
      });
    } catch (err) {
      console.error('Error al generar/subir recibo:', err);
      return res.status(500).json({
        success: false,
        message: 'Error al generar el recibo. Verifique la configuración de Cloudinary.',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined,
      });
    }

    const sale = await Sale.create({
      products: saleItems,
      totalAmount,
      totalProfit,
      receiptNumber,
      receiptUrl,
      customerName,
      quoteId,
      createdBy: req.user._id,
    });

    const populated = await Sale.findById(sale._id).populate('createdBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Venta registrada correctamente.',
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

const getSalesToday = async (req, res, next) => {
  try {
    const { start, end, timezone, label } = getZonedDayRange();

    const sales = await Sale.find({
      createdAt: { $gte: start, $lt: end },
    })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    const totalAmount = sales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.totalProfit, 0);

    res.status(200).json(buildDayReportPayload({ sales, totalAmount, totalProfit, timezone, label }));
  } catch (error) {
    next(error);
  }
};

const getSalesByDateRange = async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(0);
    const to = req.query.to ? new Date(req.query.to) : new Date();
    to.setHours(23, 59, 59, 999);

    const sales = await Sale.find({
      createdAt: { $gte: from, $lte: to },
    })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    const totalAmount = sales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.totalProfit, 0);

    res.status(200).json({
      success: true,
      count: sales.length,
      summary: { totalAmount, totalProfit },
      data: sales,
    });
  } catch (error) {
    next(error);
  }
};

const getTotalProfits = async (req, res, next) => {
  try {
    const result = await Sale.aggregate([
      { $group: { _id: null, totalAmount: { $sum: '$totalAmount' }, totalProfit: { $sum: '$totalProfit' } } },
    ]);

    const row = result[0] || { totalAmount: 0, totalProfit: 0 };
    const totalAmount = row.totalAmount || 0;
    const totalProfit = row.totalProfit || 0;

    res.status(200).json(buildProfitsPayload({ totalAmount, totalProfit }));
  } catch (error) {
    next(error);
  }
};

const getSalesHistory = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const [sales, total] = await Promise.all([
      Sale.find()
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Sale.countDocuments(),
    ]);

    res.status(200).json({
      success: true,
      count: sales.length,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      data: sales,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createSale,
  getSalesToday,
  getSalesByDateRange,
  getTotalProfits,
  getSalesHistory,
};

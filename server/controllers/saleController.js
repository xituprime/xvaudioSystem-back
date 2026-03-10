const Sale = require('../models/Sale');
const Product = require('../models/Product');
const { generateAndUploadReceipt } = require('../utils/generateReceipt');

const getNextReceiptNumber = async () => {
  const count = await Sale.countDocuments();
  return `REC-${String(count + 1).padStart(6, '0')}`;
};

const createSale = async (req, res, next) => {
  try {
    const { products: requestedItems } = req.body;

    if (!requestedItems?.length) {
      return res.status(400).json({
        success: false,
        message: 'Debe incluir al menos un producto con productId y quantity.',
      });
    }

    const productIds = requestedItems.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: productIds } });

    if (products.length !== productIds.length) {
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
    const date = new Date();

    let receiptUrl = '';
    try {
      receiptUrl = await generateAndUploadReceipt({
        receiptNumber,
        date,
        adminName,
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
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const sales = await Sale.find({
      createdAt: { $gte: today, $lt: tomorrow },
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

    const summary = result[0] || { totalAmount: 0, totalProfit: 0 };

    res.status(200).json({
      success: true,
      data: {
        totalAmount: summary.totalAmount,
        totalProfit: summary.totalProfit,
      },
    });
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

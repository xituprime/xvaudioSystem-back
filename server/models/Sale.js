const mongoose = require('mongoose');

const saleItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    publicPrice: { type: Number, required: true, min: 0 },
    purchasePrice: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    profit: { type: Number, required: true },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    products: {
      type: [saleItemSchema],
      required: true,
      validate: [(v) => Array.isArray(v) && v.length > 0, 'Debe incluir al menos un producto'],
    },
    totalAmount: { type: Number, required: true, min: 0 },
    totalProfit: { type: Number, required: true },
    receiptNumber: { type: String, required: true, unique: true },
    receiptUrl: { type: String, default: '' },
    customerName: { type: String, trim: true, default: '' },
    quoteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quote', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

saleSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Sale', saleSchema);

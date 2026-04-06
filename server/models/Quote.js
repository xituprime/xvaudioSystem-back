const mongoose = require('mongoose');

const QUOTE_STATUSES = ['pending', 'contacted', 'offered', 'accepted', 'rejected', 'cancelled'];

const quoteItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    name: { type: String, default: '' },
    publicPrice: { type: Number, default: 0, min: 0 },
    purchasePrice: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const quoteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: {
      type: [quoteItemSchema],
      required: true,
      validate: [(v) => Array.isArray(v) && v.length > 0, 'Debe incluir al menos un ítem'],
    },
    message: { type: String, default: '' },
    status: {
      type: String,
      enum: QUOTE_STATUSES,
      default: 'pending',
    },
    adminNotes: { type: String, default: '' },
    offerMessage: { type: String, default: '' },
    totalAmount: { type: Number, default: 0, min: 0 },
    totalEstimatedProfit: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

quoteSchema.pre('save', function setUpdatedAt(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Quote', quoteSchema);
module.exports.QUOTE_STATUSES = QUOTE_STATUSES;

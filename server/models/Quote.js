const mongoose = require('mongoose');

const QUOTE_STATUSES = ['pending', 'contacted', 'offered', 'accepted', 'rejected', 'cancelled'];

const quoteItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, default: 0, min: 0 },
    /** Legado (API anterior) */
    name: { type: String, default: '' },
    publicPrice: { type: Number, default: 0, min: 0 },
    purchasePrice: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const quoteSchema = new mongoose.Schema(
  {
    /** Ref canónica en Mongo (Compass / front) */
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    /** Legado: cotizaciones creadas con el modelo anterior */
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    contactName: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    customerMessage: { type: String, default: '' },
    message: { type: String, default: '' },
    items: {
      type: [quoteItemSchema],
      required: true,
      validate: [(v) => Array.isArray(v) && v.length > 0, 'Debe incluir al menos un ítem'],
    },
    status: {
      type: String,
      enum: QUOTE_STATUSES,
      default: 'pending',
    },
    adminNotes: { type: String, default: '' },
    offerMessage: { type: String, default: '' },
    total: { type: Number, default: 0, min: 0 },
    /** Legado / margen estimado */
    totalAmount: { type: Number, default: 0, min: 0 },
    totalEstimatedProfit: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

quoteSchema.pre('validate', function quoteUserRef(next) {
  if (!this.user && !this.userId) {
    this.invalidate('user', 'Debe existir user o userId');
  }
  next();
});

quoteSchema.pre('save', function setUpdatedAt(next) {
  this.updatedAt = new Date();
  if (this.customerMessage && !this.message) {
    this.message = this.customerMessage;
  }
  if (this.message && !this.customerMessage) {
    this.customerMessage = this.message;
  }
  if (this.total == null || this.total === 0) {
    if (this.totalAmount > 0) this.total = this.totalAmount;
  }
  if (this.totalAmount == null || this.totalAmount === 0) {
    if (this.total > 0) this.totalAmount = this.total;
  }
  next();
});

module.exports = mongoose.model('Quote', quoteSchema);
module.exports.QUOTE_STATUSES = QUOTE_STATUSES;

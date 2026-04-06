const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'El nombre del producto es obligatorio'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      required: [true, 'La categoría es obligatoria'],
      trim: true,
      enum: ['Bocinas', 'Alarmas', 'Estéreos', 'Cámaras de reversa', 'Otros'],
    },
    publicPrice: {
      type: Number,
      required: [true, 'El precio público es obligatorio'],
      min: [0, 'El precio no puede ser negativo'],
    },
    purchasePrice: {
      type: Number,
      required: [true, 'El precio de compra es obligatorio'],
      min: [0, 'El precio no puede ser negativo'],
    },
    stock: {
      type: Number,
      required: [true, 'El stock es obligatorio'],
      min: [0, 'El stock no puede ser negativo'],
      default: 0,
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    /** URLs en Cloudinary (canónico para el API y el front) */
    images: {
      type: [String],
      default: [],
    },
    /** Primera imagen; se mantiene sincronizada con images[0] por compatibilidad */
    imageUrl: {
      type: String,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

productSchema.pre('save', function syncImageUrl(next) {
  if (Array.isArray(this.images) && this.images.length > 0) {
    this.imageUrl = this.images[0];
  } else if (this.imageUrl && (!this.images || this.images.length === 0)) {
    this.images = [this.imageUrl];
  } else {
    this.imageUrl = this.images?.[0] || '';
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);

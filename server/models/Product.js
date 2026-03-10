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

module.exports = mongoose.model('Product', productSchema);

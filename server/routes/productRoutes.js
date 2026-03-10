const express = require('express');
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/roleMiddleware');
const { upload, handleImageUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', optionalAuth, getProducts);
router.get('/:id', optionalAuth, getProductById);

router.post('/', protect, requireAdmin, upload, handleImageUpload, createProduct);
router.put('/:id', protect, requireAdmin, upload, handleImageUpload, updateProduct);
router.delete('/:id', protect, requireAdmin, deleteProduct);

module.exports = router;

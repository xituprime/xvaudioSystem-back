const express = require('express');
const {
  createQuote,
  listMine,
  listAllAdmin,
  getById,
  patchAdmin,
  acceptQuote,
  rejectQuote,
} = require('../controllers/quoteController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin, requireClient } = require('../middleware/roleMiddleware');

const router = express.Router();

router.post('/', protect, requireClient, createQuote);
router.get('/mine', protect, listMine);
router.get('/', protect, requireAdmin, listAllAdmin);
router.get('/:id', protect, getById);
router.patch('/:id', protect, requireAdmin, patchAdmin);
router.post('/:id/accept', protect, acceptQuote);
router.post('/:id/reject', protect, rejectQuote);

module.exports = router;

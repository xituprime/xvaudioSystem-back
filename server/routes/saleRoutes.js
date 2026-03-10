const express = require('express');
const {
  createSale,
  getSalesToday,
  getSalesByDateRange,
  getTotalProfits,
  getSalesHistory,
} = require('../controllers/saleController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);
router.use(requireAdmin);

router.post('/', createSale);
router.get('/reports/day', getSalesToday);
router.get('/reports/range', getSalesByDateRange);
router.get('/reports/profits', getTotalProfits);
router.get('/reports/history', getSalesHistory);

module.exports = router;

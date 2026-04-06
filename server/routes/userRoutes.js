const express = require('express');
const { getMe, updateMe, updatePassword } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/me', getMe);
router.patch('/me', updateMe);
router.patch('/me/password', updatePassword);

module.exports = router;

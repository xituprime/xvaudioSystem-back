const express = require('express');
const {
  register,
  login,
  verifyEmailPost,
  verifyEmailGet,
  resendLimiter,
  resendVerification,
} = require('../controllers/authController');
const { getMe, updateMe, updatePassword } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.patch('/me', protect, updateMe);
router.patch('/me/password', protect, updatePassword);
router.post('/verify-email', verifyEmailPost);
router.get('/verify-email', verifyEmailGet);
router.post('/resend-verification', resendLimiter, resendVerification);

module.exports = router;

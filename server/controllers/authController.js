const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const VerificationToken = require('../models/VerificationToken');
const { sendVerificationEmail, hasSmtpConfig } = require('../utils/email');
const { authUserPayload } = require('../utils/userDto');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

function authSuccessResponse(res, status, { user, token, message }) {
  const payload = {
    success: true,
    message: message || 'OK',
    user: authUserPayload(user),
    token,
    accessToken: token,
  };
  return res.status(status).json(payload);
}

function publicVerifyUrl(token) {
  const base =
    process.env.VERIFY_LINK_BASE?.replace(/\/$/, '') ||
    process.env.SERVER_PUBLIC_URL?.replace(/\/$/, '') ||
    `http://127.0.0.1:${process.env.PORT || 5000}`;
  const pathPrefix = process.env.AUTH_VERIFY_PATH || '/api/auth/verify-email';
  return `${base}${pathPrefix.startsWith('/') ? pathPrefix : `/${pathPrefix}`}?token=${encodeURIComponent(token)}`;
}

const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email: email?.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe un usuario con ese email.',
      });
    }

    const smtp = hasSmtpConfig();
    const emailVerified = smtp ? false : true;

    const user = await User.create({
      name,
      email: email?.toLowerCase(),
      password,
      role: 'client',
      emailVerified,
    });

    let verifyMessage = '';
    if (smtp) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await VerificationToken.create({ userId: user._id, token: rawToken, expiresAt });
      const verifyUrl = publicVerifyUrl(rawToken);
      try {
        await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });
        verifyMessage = ' Revise su correo para verificar la cuenta.';
      } catch (err) {
        console.error('Error enviando verificación:', err);
        verifyMessage = ' No se pudo enviar el correo de verificación; contacte soporte.';
      }
    }

    const token = generateToken(user._id);
    const refreshed = await User.findById(user._id);

    return authSuccessResponse(res, 201, {
      user: refreshed,
      token,
      message: smtp
        ? `Registro exitoso.${verifyMessage}`
        : 'Usuario registrado correctamente.',
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join('. ') });
    }
    res.status(500).json({
      success: false,
      message: 'Error al registrar usuario.',
      error: error.message,
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email y contraseña son obligatorios.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales incorrectas.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales incorrectas.',
      });
    }

    if (user.emailVerified === false) {
      return res.status(403).json({
        success: false,
        message: 'Debe verificar su correo electrónico antes de iniciar sesión.',
      });
    }

    const token = generateToken(user._id);
    const safe = await User.findById(user._id);
    return authSuccessResponse(res, 200, {
      user: safe,
      token,
      message: 'Login exitoso.',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al iniciar sesión.',
      error: error.message,
    });
  }
};

async function verifyWithToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    return { error: 'Token de verificación requerido.' };
  }
  const record = await VerificationToken.findOne({ token: rawToken.trim() });
  if (!record || record.expiresAt < new Date()) {
    return { error: 'El enlace de verificación no es válido o ha expirado.' };
  }
  await User.findByIdAndUpdate(record.userId, { $set: { emailVerified: true } });
  await VerificationToken.deleteMany({ userId: record.userId });
  const user = await User.findById(record.userId);
  return { user };
}

const verifyEmailPost = async (req, res) => {
  try {
    const token = req.body?.token;
    const result = await verifyWithToken(token);
    if (result.error) {
      return res.status(400).json({ success: false, message: result.error });
    }
    const jwtToken = generateToken(result.user._id);
    return authSuccessResponse(res, 200, {
      user: result.user,
      token: jwtToken,
      message: 'Correo verificado correctamente.',
    });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Error al verificar correo.', error: e.message });
  }
};

const verifyEmailGet = async (req, res) => {
  try {
    const token = req.query.token;
    const result = await verifyWithToken(token);
    if (result.error) {
      return res.status(400).json({ success: false, message: result.error });
    }
    const jwtToken = generateToken(result.user._id);
    return authSuccessResponse(res, 200, {
      user: result.user,
      token: jwtToken,
      message: 'Correo verificado correctamente.',
    });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Error al verificar correo.', error: e.message });
  }
};

const { createMemoryRateLimiter } = require('../middleware/rateLimitMemory');

const resendLimiter = createMemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  key: (req) => `resend:${(req.body?.email || '').toLowerCase() || req.ip}`,
});

const resendVerification = async (req, res) => {
  try {
    const email = req.body?.email?.toLowerCase()?.trim();
    if (!email) {
      return res.status(400).json({ success: false, message: 'Indique el email.' });
    }
    if (!hasSmtpConfig()) {
      return res.status(503).json({
        success: false,
        message: 'El reenvío de verificación no está configurado en el servidor.',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'Si el correo existe y no está verificado, recibirá un enlace.',
      });
    }
    if (user.emailVerified !== false) {
      return res.status(200).json({
        success: true,
        message: 'Si el correo existe y no está verificado, recibirá un enlace.',
      });
    }

    await VerificationToken.deleteMany({ userId: user._id });
    const rawToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await VerificationToken.create({ userId: user._id, token: rawToken, expiresAt });
    const verifyUrl = publicVerifyUrl(rawToken);
    await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });

    return res.status(200).json({
      success: true,
      message: 'Si el correo existe y no está verificado, recibirá un enlace.',
    });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Error al reenviar verificación.', error: e.message });
  }
};

module.exports = {
  register,
  login,
  verifyEmailPost,
  verifyEmailGet,
  resendLimiter,
  resendVerification,
};

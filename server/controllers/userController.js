const User = require('../models/User');
const { toProfileJson } = require('../utils/userDto');

const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
    }
    res.status(200).json({ success: true, data: toProfileJson(user) });
  } catch (e) {
    next(e);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const allowed = ['name', 'phone', 'address'];
    const body = req.body || {};
    const updates = {};
    for (const k of allowed) {
      if (body[k] !== undefined) updates[k] = body[k];
    }
    if (body.telefono !== undefined && body.phone === undefined) updates.phone = body.telefono;
    if (body.direccion !== undefined && body.address === undefined) updates.address = body.direccion;

    if (body.role !== undefined) {
      return res.status(403).json({
        success: false,
        message: 'No puede cambiar su rol desde este endpoint.',
      });
    }
    if (body.email !== undefined || body.password !== undefined) {
      return res.status(400).json({
        success: false,
        message: 'Use el flujo de verificación o el endpoint de contraseña para email/contraseña.',
      });
    }

    if (Object.keys(updates).length === 0) {
      const user = await User.findById(req.user._id);
      return res.status(200).json({ success: true, data: toProfileJson(user) });
    }

    const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true });
    res.status(200).json({ success: true, data: toProfileJson(user) });
  } catch (e) {
    if (e.name === 'ValidationError') {
      const messages = Object.values(e.errors).map((x) => x.message);
      return res.status(400).json({ success: false, message: messages.join('. ') });
    }
    next(e);
  }
};

const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Se requieren currentPassword y newPassword.',
      });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'La nueva contraseña debe tener al menos 6 caracteres.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
    }
    const ok = await user.comparePassword(currentPassword);
    if (!ok) {
      return res.status(400).json({ success: false, message: 'La contraseña actual no es correcta.' });
    }
    user.password = newPassword;
    await user.save();
    res.status(200).json({ success: true, message: 'Contraseña actualizada.' });
  } catch (e) {
    next(e);
  }
};

module.exports = { getMe, updateMe, updatePassword };

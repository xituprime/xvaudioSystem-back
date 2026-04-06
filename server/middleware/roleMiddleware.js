const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado. Se requiere rol de administrador.',
    });
  }
  next();
};

const requireClient = (req, res, next) => {
  if (req.user?.role !== 'client') {
    return res.status(403).json({
      success: false,
      message: 'Solo los clientes pueden realizar esta acción.',
    });
  }
  next();
};

const isAdmin = requireAdmin;

module.exports = { requireAdmin, requireClient, isAdmin };

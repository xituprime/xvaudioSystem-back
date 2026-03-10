const multer = require('multer');
const { Readable } = require('stream');
const cloudinary = require('../config/cloudinary');

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /image\/(jpeg|jpg|png|gif|webp)/;
    if (allowed.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes (JPEG, PNG, GIF, WebP).'), false);
    }
  },
}).fields([
  { name: 'image', maxCount: 1 },
  { name: 'file', maxCount: 1 },
]);

const uploadImageToCloudinary = (buffer, folder = 'xvaudio/products') => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (err, result) => {
        if (err) return reject(err);
        if (!result?.secure_url) return reject(new Error('No se obtuvo URL de la imagen'));
        resolve(result.secure_url);
      }
    );
    Readable.from(buffer).pipe(stream);
  });
};

const handleImageUpload = async (req, res, next) => {
  const file = req.files?.image?.[0] || req.files?.file?.[0];
  if (!file) return next();

  try {
    const imageUrl = await uploadImageToCloudinary(file.buffer);
    req.body.imageUrl = imageUrl;
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Error al subir la imagen. Verifique la configuración de Cloudinary.',
    });
  }
  next();
};

module.exports = {
  upload,
  uploadImageToCloudinary,
  handleImageUpload,
};

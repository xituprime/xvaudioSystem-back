const multer = require('multer');
const { Readable } = require('stream');
const cloudinary = require('../config/cloudinary');

const MAX_IMAGES = 20;

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /image\/(jpeg|jpg|png|webp)/;
    if (allowed.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes JPEG, PNG o WebP.'), false);
    }
  },
}).fields([
  { name: 'images', maxCount: MAX_IMAGES },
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

/**
 * Sube archivos de images[] en orden; si no hay, usa image o file (primera foto).
 * Asigna req.uploadedImageUrls (array de URLs).
 */
const handleImageUpload = async (req, res, next) => {
  const fromImages = req.files?.images || [];
  const single = req.files?.image?.[0] || req.files?.file?.[0];

  const buffers = [];
  if (fromImages.length > 0) {
    for (const f of fromImages) buffers.push(f.buffer);
  } else if (single) {
    buffers.push(single.buffer);
  }

  if (buffers.length === 0) {
    req.uploadedImageUrls = [];
    return next();
  }

  try {
    const urls = [];
    for (const buf of buffers) {
      urls.push(await uploadImageToCloudinary(buf));
    }
    req.uploadedImageUrls = urls;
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
  MAX_IMAGES,
};

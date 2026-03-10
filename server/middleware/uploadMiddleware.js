const multer = require('multer');
const cloudinary = require('../config/cloudinary');
const { Readable } = require('stream');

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
}).single('image');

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

    const readable = new Readable();
    readable._read = () => {};
    readable.push(buffer);
    readable.push(null);
    readable.pipe(stream);
  });
};

const handleImageUpload = async (req, res, next) => {
  if (!req.file) return next();

  try {
    const imageUrl = await uploadImageToCloudinary(req.file.buffer);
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

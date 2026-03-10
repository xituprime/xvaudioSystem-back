const { v2: cloudinary } = require('cloudinary');

// Solo variables de entorno. Sin credenciales en código.
// CLOUDINARY_URL (cloudinary://api_key:api_secret@cloud_name) la lee el SDK automáticamente.
if (
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

module.exports = cloudinary;

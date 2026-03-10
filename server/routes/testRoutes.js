const express = require('express');
const { Readable } = require('stream');
const cloudinary = require('../config/cloudinary');

const router = express.Router();

/**
 * GET /api/test/env
 * Devuelve true/false por variable de entorno (sin mostrar valores).
 */
router.get('/env', (req, res) => {
  res.json({
    success: true,
    env: {
      MONGO_URI: Boolean(process.env.MONGO_URI?.trim()),
      JWT_SECRET: Boolean(process.env.JWT_SECRET?.trim()),
      CLOUDINARY_CLOUD_NAME: Boolean(process.env.CLOUDINARY_CLOUD_NAME?.trim()),
      CLOUDINARY_API_KEY: Boolean(process.env.CLOUDINARY_API_KEY?.trim()),
      CLOUDINARY_API_SECRET: Boolean(process.env.CLOUDINARY_API_SECRET?.trim()),
      CLOUDINARY_URL: Boolean(process.env.CLOUDINARY_URL?.trim()),
    },
  });
});

/**
 * GET /api/test/cloudinary
 * Sube un archivo de prueba (texto en memoria) a Cloudinary y devuelve success si funciona.
 */
router.get('/cloudinary', async (req, res) => {
  try {
    const testContent = Buffer.from('Test XV Audio Backend - ' + new Date().toISOString(), 'utf8');

    const url = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'raw',
          folder: 'xvaudio/test',
          public_id: `test_${Date.now()}`,
        },
        (err, result) => {
          if (err) return reject(err);
          if (!result?.secure_url) return reject(new Error('No se obtuvo URL'));
          resolve(result.secure_url);
        }
      );
      Readable.from(testContent).pipe(stream);
    });

    res.json({
      success: true,
      message: 'Subida a Cloudinary correcta.',
      uploadUrl: url,
    });
  } catch (err) {
    console.error('Test Cloudinary error:', err.message);
    res.status(500).json({
      success: false,
      message: 'Error al subir a Cloudinary. Verifique CLOUDINARY_* en .env',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
});

module.exports = router;

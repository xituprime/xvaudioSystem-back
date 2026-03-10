/**
 * Valida variables de entorno requeridas al iniciar el servidor.
 * Si falta alguna crítica, muestra error claro y termina el proceso.
 */
function validateEnv() {
  const missing = [];

  if (!process.env.MONGO_URI?.trim()) {
    missing.push('MONGO_URI');
  }

  if (!process.env.JWT_SECRET?.trim()) {
    missing.push('JWT_SECRET');
  }

  const hasCloudinaryUrl = process.env.CLOUDINARY_URL?.trim();
  const hasCloudinaryVars =
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
    process.env.CLOUDINARY_API_KEY?.trim() &&
    process.env.CLOUDINARY_API_SECRET?.trim();

  if (!hasCloudinaryUrl && !hasCloudinaryVars) {
    missing.push('CLOUDINARY (usa CLOUDINARY_URL o CLOUDINARY_CLOUD_NAME + API_KEY + API_SECRET)');
  }

  if (missing.length > 0) {
    console.error('Error: Faltan variables de entorno requeridas en .env:');
    missing.forEach((m) => console.error('  -', m));
    console.error('\nConfigure el archivo .env y vuelva a iniciar el servidor.');
    process.exit(1);
  }
}

module.exports = { validateEnv };

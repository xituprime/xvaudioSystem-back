const nodemailer = require('nodemailer');

function hasSmtpConfig() {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function createTransport() {
  if (!hasSmtpConfig()) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE) === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function sendVerificationEmail({ to, name, verifyUrl }) {
  const transport = createTransport();
  if (!transport) return { sent: false };

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await transport.sendMail({
    from,
    to,
    subject: 'Verifica tu correo — XV Audio',
    text: `Hola ${name || ''},\n\nVerifica tu cuenta abriendo: ${verifyUrl}\n\nSi no creaste esta cuenta, ignora este mensaje.`,
    html: `<p>Hola ${name || ''},</p><p><a href="${verifyUrl}">Verificar correo</a></p><p>Si el enlace no funciona, copia y pega: ${verifyUrl}</p>`,
  });
  return { sent: true };
}

module.exports = { hasSmtpConfig, sendVerificationEmail };

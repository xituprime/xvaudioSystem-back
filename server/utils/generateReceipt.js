const PDFDocument = require('pdfkit');
const { Readable } = require('stream');
const cloudinary = require('../config/cloudinary');

const BUSINESS_NAME = process.env.BUSINESS_NAME || 'XV Audio';

/**
 * Genera el buffer del PDF del recibo.
 * @param {Object} options
 * @param {string} options.receiptNumber
 * @param {Date} options.date
 * @param {string} options.adminName
 * @param {string} [options.customerName]
 * @param {Array<{ name: string, quantity: number, publicPrice: number, subtotal: number }>} options.items
 * @param {number} options.totalAmount
 * @param {number} options.totalProfit
 * @returns {Promise<Buffer>}
 */
function generateReceiptBuffer({
  receiptNumber,
  date,
  adminName,
  customerName,
  items,
  totalAmount,
  totalProfit,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).text(BUSINESS_NAME, { align: 'center' });
    doc.moveDown();
    doc.fontSize(10).text('Recibo de venta', { align: 'center' });
    doc.moveDown(0.5);

    doc.fontSize(9);
    doc.text(`Nº Recibo: ${receiptNumber}`);
    doc.text(`Fecha: ${date.toLocaleString('es-GT')}`);
    doc.text(`Atendido por: ${adminName}`);
    if (customerName) {
      doc.text(`Cliente: ${customerName}`);
    }
    doc.moveDown(1);

    doc.text('Producto', 50, doc.y);
    doc.text('Cant.', 250, doc.y);
    doc.text('P. unit.', 300, doc.y);
    doc.text('Subtotal', 380, doc.y);
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.3);

    items.forEach((item) => {
      doc.text(item.name.substring(0, 35), 50, doc.y);
      doc.text(String(item.quantity), 250, doc.y);
      doc.text(`Q ${Number(item.publicPrice).toFixed(2)}`, 300, doc.y);
      doc.text(`Q ${Number(item.subtotal).toFixed(2)}`, 380, doc.y);
      doc.moveDown(0.4);
    });

    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.5);

    doc.fontSize(11).text(`Total: Q ${Number(totalAmount).toFixed(2)}`, 300, doc.y, { align: 'right' });
    doc.moveDown(0.3);
    doc.fontSize(9).text(`Ganancia total: Q ${Number(totalProfit).toFixed(2)}`, 300, doc.y, { align: 'right' });
    doc.moveDown(2);
    doc.fontSize(8).text('Gracias por su compra', { align: 'center' });

    doc.end();
  });
}

/**
 * Sube el buffer del PDF a Cloudinary y devuelve la URL segura.
 * @param {Buffer} pdfBuffer
 * @param {string} receiptNumber
 * @returns {Promise<string>} URL del PDF en Cloudinary
 */
function uploadReceiptToCloudinary(pdfBuffer, receiptNumber) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'raw',
        folder: 'xvaudio/receipts',
        public_id: `recibo_${receiptNumber}_${Date.now()}`,
      },
      (err, result) => {
        if (err) return reject(err);
        if (!result?.secure_url) return reject(new Error('No se obtuvo URL del recibo'));
        resolve(result.secure_url);
      }
    );
    Readable.from(pdfBuffer).pipe(stream);
  });
}

/**
 * Genera el recibo en PDF y lo sube a Cloudinary. Retorna la URL.
 */
async function generateAndUploadReceipt(saleData) {
  const buffer = await generateReceiptBuffer(saleData);
  const url = await uploadReceiptToCloudinary(buffer, saleData.receiptNumber);
  return url;
}

module.exports = {
  generateReceiptBuffer,
  uploadReceiptToCloudinary,
  generateAndUploadReceipt,
};

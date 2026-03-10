const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    throw new Error('MONGO_URI no está definida en las variables de entorno (.env)');
  }
  const conn = await mongoose.connect(uri);
  console.log(`MongoDB conectado: ${conn.connection.host}`);
  return conn;
};

module.exports = connectDB;

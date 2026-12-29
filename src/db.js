const mongoose = require('mongoose');
const config = require('../../config');

let connectingPromise = null;

async function connectDb() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectingPromise) return connectingPromise;
  mongoose.set('strictQuery', true);
  connectingPromise = mongoose.connect(config.mongoUri).finally(() => {
    connectingPromise = null;
  });
  await connectingPromise;
  console.log('[DB] Connected to MongoDB');
  return mongoose.connection;
}

module.exports = { connectDb };

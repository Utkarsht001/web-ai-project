require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
const { seedMongoIfEmpty } = require('./utils/dataStore');

const PORT = process.env.PORT || 5000;

async function startServer() {
  const db = await connectDB();
  if (db.connected) {
    await seedMongoIfEmpty();
  }
  app.listen(PORT, () => {
    console.log(`Utkarsh Tripathi Full-Stack Web & AI Server running on http://localhost:${PORT}`);
    console.log(`Swagger API Docs available at http://localhost:${PORT}/api-docs`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
module.exports.startServer = startServer;

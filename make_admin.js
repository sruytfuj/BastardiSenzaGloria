require('dotenv').config();
const mongoose = require('mongoose');
const { User } = require('./db/models');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/BotTelegramGame';

async function makeAdmin(telegramId) {
  try {
    await mongoose.connect(MONGO_URI);
    const user = await User.findOneAndUpdate(
      { telegramId: telegramId.toString() },
      { isAdmin: true },
      { new: true }
    );
    if (user) {
      console.log(`Utente ${user.pseudonym} (ID: ${telegramId}) ora è un GranVisir!`);
    } else {
      console.log('Utente non trovato. Assicurati che abbia già usato /start in precedenza.');
    }
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.connection.close();
  }
}

// Prende l'ID come argomento da riga di comando: node make_admin.js 1234567
const id = process.argv[2];
if (!id) {
  console.log('Uso: node make_admin.js [TELEGRAM_ID]');
} else {
  makeAdmin(id);
}

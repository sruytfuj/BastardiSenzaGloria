require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const mongoose = require('mongoose');
const { User, Task, History } = require('./db/models');
const { updateUserXP, openSurpriseBox } = require('./logic/game');

// Environment variables
const BOT_TOKEN = process.env.TELEGRAM_TOKEN;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/BotTelegramGame';

const bot = new Telegraf(BOT_TOKEN);

// Connect to MongoDB
mongoose.connect(MONGO_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// --- BOT COMMANDS ---

// /start - Register user
bot.start(async (ctx) => {
  const telegramId = ctx.from.id.toString();
  const username = ctx.from.username;

  let user = await User.findOne({ telegramId });
  if (!user) {
    ctx.reply('Benvenuto nell\'RPG Manageriale! Scegli uno pseudonimo per iniziare (scrivi: /name TuoNome)');
  } else {
    ctx.reply(`Bentornato, ${user.pseudonym}! Livello: ${user.level} | XP: ${user.xp}`);
  }
});

// /name - Set pseudonym
bot.command('name', async (ctx) => {
  const telegramId = ctx.from.id.toString();
  const name = ctx.message.text.split(' ').slice(1).join(' ');

  if (!name) return ctx.reply('Per favore, specifica un nome: /name TuoPseudonimo');

  let user = await User.findOneAndUpdate(
    { telegramId },
    { pseudonym: name, username: ctx.from.username },
    { upsert: true, new: true }
  );

  ctx.reply(`Piacere di conoscerti, ${user.pseudonym}! Sei pronto per gli ordini del GranVisir?`);
});

// /status - Check stats
bot.command('status', async (ctx) => {
  const user = await User.findOne({ telegramId: ctx.from.id.toString() });
  if (!user) return ctx.reply('Usa /start per registrarti.');

  ctx.reply(
    `📋 **PROFILO DI ${user.pseudonym.toUpperCase()}**\n` +
    `🔸 Livello: ${user.level}\n` +
    `🔸 Esperienza: ${user.xp} XP\n` +
    `🔸 Crediti: ${user.credits}\n\n` +
    `Usa /tasks per vedere i tuoi compiti.`
  );
});

// /tasks - List active tasks
bot.command('tasks', async (ctx) => {
  const user = await User.findOne({ telegramId: ctx.from.id.toString() });
  if (!user) return ctx.reply('Usa /start per registrarti.');

  const tasks = await Task.find({ assignedTo: user._id, status: 'active' });
  if (tasks.length === 0) return ctx.reply('Nessun compito attivo al momento. Attendi ordini dal GranVisir.');

  let msg = '📜 **I TUOI COMPITI:**\n\n';
  tasks.forEach((t, i) => {
    msg += `${i + 1}. **${t.title}**\n   _${t.description}_\n   Premio: ${t.points} XP\n\n`;
  });
  msg += 'Invia una foto per completare un compito.';
  ctx.reply(msg, { parse_mode: 'Markdown' });
});

// Photo handling - Submit evidence
bot.on('photo', async (ctx) => {
  const user = await User.findOne({ telegramId: ctx.from.id.toString() });
  if (!user) return;

  const activeTask = await Task.findOne({ assignedTo: user._id, status: 'active' });
  if (!activeTask) return ctx.reply('Non hai compiti attivi da completare con una foto.');

  const photoId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
  activeTask.status = 'pending_approval';
  activeTask.evidence = {
    photoId,
    timestamp: new Date(),
    comment: ctx.message.caption || ''
  };
  await activeTask.save();

  ctx.reply('Testimonianza ricevuta! In attesa dell\'approvazione del GranVisir.');
});

// --- ADMIN COMMANDS (GranVisir) ---

// /assign - Grant task to user (GranVisir only)
// Usage: /assign @username Title | Description | Points
bot.command('assign', async (ctx) => {
  const admin = await User.findOne({ telegramId: ctx.from.id.toString() });
  if (!admin || !admin.isAdmin) return ctx.reply('Solo il GranVisir può assegnare compiti.');

  const parts = ctx.message.text.split(' ').slice(1).join(' ').split('|');
  if (parts.length < 4) return ctx.reply('Uso: /assign @username Titolo | Descrizione | Punti');

  const targetUsername = parts[0].trim().replace('@', '');
  const title = parts[1].trim();
  const desc = parts[2].trim();
  const pts = parseInt(parts[3].trim());

  const targetUser = await User.findOne({ username: targetUsername });
  if (!targetUser) return ctx.reply(`Utente @${targetUsername} non trovato nel database.`);

  await Task.create({
    title,
    description: desc,
    points: pts,
    assignedTo: targetUser._id
  });

  ctx.reply(`Compito assegnato a ${targetUser.pseudonym}.`);
  bot.telegram.sendMessage(targetUser.telegramId, `🔴 **NUOVO ORDINE DEL GRANVISIR:**\n\n${title}\n${desc}`);
});

// /pending - List tasks waiting for approval (GranVisir only)
bot.command('pending', async (ctx) => {
  const admin = await User.findOne({ telegramId: ctx.from.id.toString() });
  if (!admin || !admin.isAdmin) return ctx.reply('Solo il GranVisir può vedere i compiti in sospeso.');

  const pending = await Task.find({ status: 'pending_approval' }).populate('assignedTo');
  if (pending.length === 0) return ctx.reply('Nessun compito in attesa di approvazione.');

  let msg = '⏳ **COMPITI IN ATTESA:**\n\n';
  pending.forEach((t) => {
    msg += `ID: \`${t._id}\`\nUtente: ${t.assignedTo.pseudonym}\nTitolo: ${t.title}\n\n`;
  });
  msg += 'Usa /approve [ID] o /reject [ID]';
  ctx.reply(msg, { parse_mode: 'Markdown' });
});

// /approve - Approve a task
bot.command('approve', async (ctx) => {
  const admin = await User.findOne({ telegramId: ctx.from.id.toString() });
  if (!admin || !admin.isAdmin) return;

  const taskId = ctx.message.text.split(' ')[1];
  if (!taskId) return ctx.reply('Specifica l\'ID del compito.');

  const task = await Task.findById(taskId).populate('assignedTo');
  if (!task) return ctx.reply('Compito non trovato.');

  task.status = 'completed';
  await task.save();

  const user = task.assignedTo;
  const result = await updateUserXP(user.telegramId, task.points);

  ctx.reply(`✅ Compito approvato! ${user.pseudonym} ha ricevuto ${task.points} XP.`);
  bot.telegram.sendMessage(user.telegramId, `🌟 **ORDINE COMPLETATO!**\n\nHai ricevuto ${task.points} XP e sei al livello ${user.level}.`);
});

// /box - Open surprise box
bot.command('box', async (ctx) => {
  const user = await User.findOne({ telegramId: ctx.from.id.toString() });
  if (!user) return;

  const result = openSurpriseBox();
  if (result.type === 'xp') {
    await updateUserXP(user.telegramId, result.value);
  } else if (result.type === 'credits') {
    user.credits += result.value;
    await user.save();
  }

  ctx.reply(`🎁 **PACCO A SORPRESA:**\n\n${result.msg}`);
});

// Launch bot
bot.launch();
console.log('Bot is running...');

// Graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));

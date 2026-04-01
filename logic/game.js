const { User, Task, History } = require('../db/models');

/**
 * Calculate level based on XP.
 * Formula: Level = floor(sqrt(XP / 100)) + 1
 * e.g., 0 XP = Level 1, 100 XP = Level 2, 400 XP = Level 3.
 */
function calculateLevel(xp) {
  if (xp < 0) return 1;
  return Math.floor(Math.sqrt(xp / 100)) + 1;
}

/**
 * Handle XP change and potential level up/down.
 */
async function updateUserXP(telegramId, xpChange) {
  const user = await User.findOne({ telegramId });
  if (!user) throw new Error('User not found');

  user.xp += xpChange;
  if (user.xp < 0) user.xp = 0;

  const newLevel = calculateLevel(user.xp);
  const oldLevel = user.level;
  user.level = newLevel;

  await user.save();

  if (newLevel > oldLevel) {
    await History.create({
      userId: user._id,
      action: 'level_up',
      details: `Salito al livello ${newLevel}!`
    });
    return { levelUp: true, newLevel };
  } else if (newLevel < oldLevel) {
    await History.create({
      userId: user._id,
      action: 'level_down',
      details: `Sceso al livello ${newLevel}...`
    });
    return { levelDown: true, newLevel };
  }

  return { levelUp: false, levelDown: false };
}

/**
 * Open a surprise box.
 */
function openSurpriseBox() {
  const outcomes = [
    { type: 'xp', value: 50, msg: 'Hai trovato 50 XP!' },
    { type: 'credits', value: 20, msg: 'Hai trovato 20 crediti!' },
    { type: 'item', value: 'Mantello del Visir', msg: 'Hai trovato un oggetto raro: Mantello del Visir!' },
    { type: 'nothing', value: 0, msg: 'Il pacco era vuoto... sfortuna!' }
  ];
  return outcomes[Math.floor(Math.random() * outcomes.length)];
}

module.exports = {
  calculateLevel,
  updateUserXP,
  openSurpriseBox
};

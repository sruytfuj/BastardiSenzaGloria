const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  telegramId: { type: String, required: true, unique: true },
  username: String,
  pseudonym: { type: String, required: true },
  level: { type: Number, default: 1 },
  xp: { type: Number, default: 0 },
  credits: { type: Number, default: 0 },
  inventory: [String],
  isAdmin: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const TaskSchema = new mongoose.Schema({
  title: String,
  description: String,
  points: { type: Number, default: 10 },
  status: { type: String, enum: ['active', 'pending_approval', 'completed', 'failed'], default: 'active' },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  evidence: {
    photoId: String,
    timestamp: Date,
    comment: String
  },
  deadline: Date,
  createdAt: { type: Date, default: Date.now }
});

const HistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  action: String, // e.g., 'task_completed', 'level_up', 'received_gift'
  details: String,
  timestamp: { type: Date, default: Date.now }
});

module.exports = {
  User: mongoose.model('User', UserSchema),
  Task: mongoose.model('Task', TaskSchema),
  History: mongoose.model('History', HistorySchema)
};

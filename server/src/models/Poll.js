import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  votesCount: { type: Number, default: 0 }
});

const pollSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 1000 },
  options: { type: [optionSchema], validate: v => Array.isArray(v) && v.length >= 2 && v.length <= 20 },
  creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  category: { type: String, enum: ['business','technology','education','entertainment','lifestyle','community','sports','other'], default: 'other', index: true },
  tags: { type: [String], default: [], validate: v => v.length <= 10 },
  settings: {
    isAnonymous: { type: Boolean, default: false },
    requireAuth: { type: Boolean, default: true },
    allowMultiple: { type: Boolean, default: false },
    minSelections: { type: Number, default: 1 },
    maxSelections: { type: Number, default: 1 },
    hideResultsBeforeVote: { type: Boolean, default: false },
    startsAt: { type: Date },
    expiresAt: { type: Date }
  },
  status: { type: String, enum: ['draft','scheduled','active','closed','expired'], default: 'active', index: true }
}, { timestamps: true });

pollSchema.index({ status: 1, 'settings.expiresAt': 1 });
pollSchema.index({ title: 'text', tags: 'text' });

// Lazy expiration helper
pollSchema.methods.isExpired = function () {
  if (this.status === 'expired' || this.status === 'closed') return this.status === 'expired' ? true : false;
  if (this.settings?.expiresAt && new Date() > this.settings.expiresAt) return true;
  return false;
};

pollSchema.methods.isActiveNow = function () {
  const now = new Date();
  if (this.status === 'closed' || this.status === 'expired' || this.status === 'draft') return false;
  if (this.settings?.startsAt && now < this.settings.startsAt) return false;
  if (this.settings?.expiresAt && now > this.settings.expiresAt) return false;
  return true;
};

export default mongoose.models.Poll || mongoose.model('Poll', pollSchema);

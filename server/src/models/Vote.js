import mongoose from 'mongoose';

const voteSchema = new mongoose.Schema({
  poll: { type: mongoose.Schema.Types.ObjectId, ref: 'Poll', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  selectedOptions: [{ type: mongoose.Schema.Types.ObjectId, required: true }],
}, { timestamps: true });

voteSchema.index({ poll: 1, user: 1 }, { unique: true });

export default mongoose.models.Vote || mongoose.model('Vote', voteSchema);

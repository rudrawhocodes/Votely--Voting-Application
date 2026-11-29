import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema({
  poll: { type: mongoose.Schema.Types.ObjectId, ref: 'Poll', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, trim: true, maxlength: 500 },
  reactions: { type: Map, of: Number, default: {} }
}, { timestamps: true });

export default mongoose.models.Comment || mongoose.model('Comment', commentSchema);
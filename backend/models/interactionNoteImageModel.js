import mongoose from 'mongoose';

const { Schema } = mongoose;

const interactionNoteImageSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  originalName: { type: String, default: 'clipboard.png' },
  mime: { type: String, required: true },
  size: { type: Number, required: true, default: 0 },
  data: { type: Buffer, required: true },
}, { timestamps: true });

export default mongoose.model('InteractionNoteImage', interactionNoteImageSchema);

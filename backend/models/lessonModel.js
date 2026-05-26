import mongoose from 'mongoose';
import { LESSON_TEAM_OPTIONS } from '../utils/teamOptions.js';

const Schema = mongoose.Schema;

const lessonSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  team: { type: String, enum: LESSON_TEAM_OPTIONS, default: 'Geral' },
  content: { type: String, default: '' },
  author: { type: String, default: '' },
  attachments: { type: [Schema.Types.Mixed], default: [] },
  isLesson: { type: Boolean, default: true },
  classification: {
    categoria: { type: String },
    sub_categoria: { type: String },
    justificativa: { type: String },
  },
  createdAt: { type: Date, default: () => new Date() },
}, { timestamps: true });

export default mongoose.model('Lesson', lessonSchema);


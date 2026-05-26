import mongoose from 'mongoose';
import { costsSchema } from './costsSchema.js';

const Schema = mongoose.Schema;

const cronogramVersionSchema = new Schema({
  title: String,
  description: { type: String, default: '' },
  others: { type: Schema.Types.Mixed, default: {} },
  pricing: {
    mode: { type: String, enum: ['fixed', 'daily'], default: 'fixed' },
    dailyCount: { type: Number, default: 1 },
  },
  grid: {
    baseDate: String,
    hoursPerDay: Number,
    durationMode: { type: String, enum: ['sum', 'max'], default: 'max' },
    taskColWidth: Number,
    cols: [{
      id: String,
      kind: { type: String, enum: ['labor', 'otherCost'], default: 'labor' },
      role: String,
      regime: { type: String, enum: ['CLT', 'PJ'], default: 'CLT' },
      label: String,
      category: String,
      itemId: String,
      unitPrice: Number,
      otherCostId: String,
      linkToColId: String,
      multiplier: Number,
    }],
    rows: [{
      id: String,
      name: String,
      place: String,
      stage: Number,
      predecessor: String,
    }],
    cellDays: { type: Schema.Types.Mixed, default: {} },
    nextColId: Number,
    nextRowId: Number,
  },
  costs: costsSchema,
}, { timestamps: true });

export default mongoose.model('CronogramVersion', cronogramVersionSchema);

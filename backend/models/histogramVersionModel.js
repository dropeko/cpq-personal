import mongoose from 'mongoose';
import { costsSchema } from './costsSchema.js';

const Schema = mongoose.Schema;

const proposalColumnSchema = new Schema({
  id: Number,
  date: String, // formato 'YYYY-MM-DD'
  typeHours: String // formato 'DU8', 'NO6', etc.
}, { _id: false });

const proposalRowDataSchema = new Schema({
  integracao: Number,
  mobilizacao: Number,
  desmobilizacao: Number
}, { _id: false });

const proposalRowSchema = new Schema({
  role: String,
  label: String,
  regime: { type: String, enum: ['CLT', 'PJ'] },
  notes: String,
  workplace: { type: String, enum: ['field', 'office'] },
  workers: Number,
  days: Number,
  extras: proposalRowDataSchema,
  data: { type: Map, of: Number } // keys like "1_D", "2_N"
}, { _id: false });

const histogramVersionSchema = new Schema({
  title: String,
  description: { type: String, default: '' },
  others: { type: Schema.Types.Mixed, default: {} },
  pricing: {
    mode: { type: String, enum: ['fixed', 'daily'], default: 'fixed' },
    dailyCount: { type: Number, default: 1 }
  },
  grid: {
    baseDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0]
    },
    shiftMode: { type: String, enum: ['day', 'night', 'both'], default: 'both' },
    additional: { type: String, enum: ['none', 'hazard_pay', 'offshore_work'], default: 'none' },
    extrasVisibility: {
      integracao: { type: Boolean, default: true },
      mobilizacao: { type: Boolean, default: true },
      desmobilizacao: { type: Boolean, default: true },
    },
    columns: [proposalColumnSchema],
    nextColId: Number,
    rows: { type: Map, of: proposalRowSchema }
  },
  costs: costsSchema,
}, { timestamps: true });

export default mongoose.model('HistogramVersion', histogramVersionSchema);

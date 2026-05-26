import mongoose from 'mongoose';

const Schema = mongoose.Schema;

const rowSchema = new Schema({
  code: { type: String, default: '' },
  description: { type: String, default: '' },
  labor: {
    baseSalary: { type: Number, default: 0 },
    chargesPct: { type: Number, default: 69 },
  },
  logistics: {
    lodging: { type: Number, default: 0 },
    vehicleRental: { type: Number, default: 0 },
    fuel: { type: Number, default: 0 },
    transfer: { type: Number, default: 0 },
    food: { type: Number, default: 0 },
  },
  supplies: {
    consumables: { type: Number, default: 0 },
    lifeInsurance: { type: Number, default: 1 },
    epi: { type: Number, default: 15 },
    aso: { type: Number, default: 3.56 },
    healthPlan: { type: Number, default: 19 },
  },
  bdi: {
    isqPct: { type: Number, default: 59 },
    thirdPct: { type: Number, default: 40 },
  },
}, { _id: false });

const qqpSimplificadaVersionSchema = new Schema({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  others: { type: Schema.Types.Mixed, default: {} },
  rows: { type: [rowSchema], default: () => ([{}]) },
  interactionNotes: { type: [Schema.Types.Mixed], default: [] },
}, { timestamps: true });

export default mongoose.model('QqpSimplificadaVersion', qqpSimplificadaVersionSchema);

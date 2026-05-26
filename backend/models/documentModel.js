import mongoose from 'mongoose';

const Schema = mongoose.Schema;

const documentSchema = new Schema({
  type: { type: String, enum: ['histogram', 'cronogram', 'tecproposal', 'qqpsimplificada', 'ciclofinanceiro'], required: true },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, default: '' },
  access: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  title: String,
  consolidated: { type: Schema.Types.Mixed, default: false },
  includeInTotal: { type: Boolean, default: true },
  date: {
    type: String,
    default: () => new Date().toISOString().split('T')[0]
  },
  versions: [{ type: Schema.Types.ObjectId, refPath: 'versionModel' }],
  versionModel: { type: String, required: true, enum: ['HistogramVersion', 'CronogramVersion', 'TecProposalVersion', 'QqpSimplificadaVersion', 'FinancialCycleVersion'] },
  business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
  others: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true });

export default mongoose.model('Document', documentSchema);

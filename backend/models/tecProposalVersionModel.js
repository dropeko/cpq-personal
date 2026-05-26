import mongoose from 'mongoose';

const Schema = mongoose.Schema;

const tecProposalVersionSchema = new Schema({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  others: { type: Schema.Types.Mixed, default: {} },
  num: { type: Number, default: null },
  requester: {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    telephone: { type: String, default: '' }
  },
  team: {
    analyst: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' }
    },
    technician: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' }
    }
  },
  narrative: {
    briefDescription: { type: String, default: '' },
    serviceDescription: { type: String, default: '' },
    objetives: { type: String, default: '' },
    scope: { type: String, default: '' },
    outOfScope: { type: String, default: '' },
    methodology: { type: String, default: '' },
    deliverables: { type: String, default: '' },
    assumptions: { type: String, default: '' }
  },
  responsabilities: {
    provider: { type: String, default: '' },
    client: { type: String, default: '' }
  },
  commercial: {
    deadline: { type: String, default: '' },
    mobilization: { type: String, default: '' },
    contract: { type: String, default: '' },
    workHours: { type: Number, default: null },
    price: { type: Number, default: null }
  }
}, { timestamps: true });

export default mongoose.model('TecProposalVersion', tecProposalVersionSchema);
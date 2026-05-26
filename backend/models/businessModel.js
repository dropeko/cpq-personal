import mongoose from 'mongoose';
import { BUSINESS_TEAM_OPTIONS, getTeamStorageVariants } from '../utils/teamOptions.js';

const Schema = mongoose.Schema;

const BUSINESS_TEAM_ENUM = Array.from(new Set(BUSINESS_TEAM_OPTIONS.flatMap((team) => getTeamStorageVariants(team, { allowGeneral: true }))));

const businessSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  client: String,
  ploomesClientId: Number,
  ploomesClientName: String,
  ploomesClientDocument: String,
  ploomesDealId: Number,
  ploomesDealTitle: String,
  ploomesDealAmount: Number,
  ploomesDealContact: String,
  interactionNotes: { type: [Schema.Types.Mixed], default: [] },
  description: { type: String, default: '' },
  serviceExecutionPlace: { type: String, default: '' },
  title: String,
  team: { type: String, enum: BUSINESS_TEAM_ENUM, default: 'Comercial' },
  others: { type: Schema.Types.Mixed, default: {} },
  date: {
    type: String,
    default: () => new Date().toISOString().split('T')[0]
  }
}, { timestamps: true });

export default mongoose.model('Business', businessSchema);

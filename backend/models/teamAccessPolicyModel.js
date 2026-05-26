import mongoose from 'mongoose';
import { TEAM_OPTIONS, getTeamStorageVariants } from '../utils/teamOptions.js';

const Schema = mongoose.Schema;

const PERMISSION_OPTIONS = [
  'Apenas seus negocios',
  'Apenas negocios da sua equipe',
  'Todos os negocios',
];
const CONTRACT_PERMISSION_OPTIONS = [
  'Apenas seus contratos',
  'Apenas contratos da sua equipe',
  'Todos os contratos',
];
const PAGE_ACCESS_OPTIONS = ['dashboard', 'allBusinesses', 'operations', 'lessonsLearned', 'onlineRepository'];
const TEAM_POLICY_ENUM = Array.from(new Set(TEAM_OPTIONS.flatMap((team) => getTeamStorageVariants(team))));

const teamAccessPolicySchema = new Schema({
  team: { type: String, enum: TEAM_POLICY_ENUM, required: true, unique: true },
  permission: { type: String, enum: PERMISSION_OPTIONS, required: true },
  editPermission: { type: String, enum: PERMISSION_OPTIONS, required: true },
  contractPermission: { type: String, enum: CONTRACT_PERMISSION_OPTIONS, default: 'Apenas seus contratos' },
  contractEditPermission: { type: String, enum: CONTRACT_PERMISSION_OPTIONS, default: 'Apenas seus contratos' },
  pageAccess: [{ type: String, enum: PAGE_ACCESS_OPTIONS }],
}, { timestamps: true });

export default mongoose.model('TeamAccessPolicy', teamAccessPolicySchema);

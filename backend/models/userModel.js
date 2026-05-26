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
const LEGACY_PERMISSION_OPTIONS = ['Seus negocios', 'Negocios da sua equipe'];
const PAGE_ACCESS_OPTIONS = ['dashboard', 'allBusinesses', 'operations', 'lessonsLearned', 'onlineRepository'];
const USER_TEAM_ENUM = Array.from(new Set(TEAM_OPTIONS.flatMap((team) => getTeamStorageVariants(team))));

const userSchema = new Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  private: {
    password: { type: String, required: true },
    confirmationCode: String,
    isConfirmed: { type: Boolean, default: false },
    resetPasswordToken: String,
    resetPasswordExpires: Date
  },
  profilePicture: { type: String },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  team: { type: String, enum: USER_TEAM_ENUM, default: 'Comercial' },
  permission: { type: String, enum: [...PERMISSION_OPTIONS, ...LEGACY_PERMISSION_OPTIONS] },
  editPermission: { type: String, enum: [...PERMISSION_OPTIONS, ...LEGACY_PERMISSION_OPTIONS] },
  contractPermission: { type: String, enum: CONTRACT_PERMISSION_OPTIONS },
  contractEditPermission: { type: String, enum: CONTRACT_PERMISSION_OPTIONS },
  pageAccess: { type: [{ type: String, enum: PAGE_ACCESS_OPTIONS }], default: undefined },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  others: { type: Schema.Types.Mixed, default: {} }
});

userSchema.set('toJSON', {
  transform: function (doc, ret, options) {
    delete ret.private;
    return ret;
  }
});

export default mongoose.model('User', userSchema);

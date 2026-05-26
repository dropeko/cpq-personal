import mongoose from 'mongoose';
import { BUSINESS_TEAM_OPTIONS, getTeamStorageVariants } from '../utils/teamOptions.js';

const Schema = mongoose.Schema;
const BUSINESS_TEAM_ENUM = Array.from(new Set(BUSINESS_TEAM_OPTIONS.flatMap((team) => getTeamStorageVariants(team, { allowGeneral: true }))));

export const OPERATION_PROJECT_STAGE_OPTIONS = [
  'Abertura',
  'Contrato em andamento',
  'Contrato encerrado',
];

export const OPERATION_PROJECT_BILLING_STATUS_OPTIONS = [
  'pendente',
  'concluido',
];

const billingTicketSchema = new Schema({
  measurementDate: { type: String, default: '' },
  costCenter: { type: String, default: '' },
  bmContact: { type: String, default: '' },
  value: { type: Number, default: 0 },
  comments: { type: String, default: '' },
  invoiceNumber: { type: String, default: '' },
  status: {
    type: String,
    enum: OPERATION_PROJECT_BILLING_STATUS_OPTIONS,
    default: 'pendente',
  },
  requestedAt: { type: Date, default: Date.now },
  finalizedAt: { type: Date, default: null },
}, { _id: true });

const operationProjectSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  team: { type: String, enum: BUSINESS_TEAM_ENUM, default: 'Comercial' },
  name: { type: String, required: true, trim: true },
  client: { type: String, default: '' },
  totalValue: { type: Number, default: 0 },
  projectStage: {
    type: String,
    enum: OPERATION_PROJECT_STAGE_OPTIONS,
    default: 'Abertura',
  },
  linkedBusinessId: { type: String, default: '' },
  linkedBusinessTitle: { type: String, default: '' },
  scope: { type: String, default: '' },
  operationsResponsible: { type: String, default: '' },
  commercialResponsible: { type: String, default: '' },
  costCenterNumber: { type: String, default: '' },
  companyCnpj: { type: String, default: '' },
  supplyContacts: { type: String, default: '' },
  purchaseOrder: { type: String, default: '' },
  expectedEquipment: { type: String, default: '' },
  serviceConditions: { type: String, default: '' },
  requiredEpis: { type: String, default: '' },
  artIssuanceLocation: { type: String, default: '' },
  adjustmentIndex: { type: String, default: '' },
  integration: { type: String, default: '' },
  trainingList: { type: String, default: '' },
  requiredCertifications: { type: String, default: '' },
  requiredAccessDocumentation: { type: String, default: '' },
  badgeReleaseDeadline: { type: String, default: 'Apos integracao' },
  requiredActions: {
    openingMeeting: { type: Boolean, default: false },
    riskMatrixValidation: { type: Boolean, default: false },
    artRequest: { type: Boolean, default: false },
    satisfactionSurveyProgress: { type: Boolean, default: false },
    projectClosing: { type: Boolean, default: false },
    satisfactionSurveyClosing: { type: Boolean, default: false },
  },
  billingTickets: { type: [billingTicketSchema], default: [] },
  interactionNotes: { type: [Schema.Types.Mixed], default: [] },
  others: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true });

export default mongoose.model('OperationProject', operationProjectSchema);

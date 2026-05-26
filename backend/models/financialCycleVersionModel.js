import mongoose from 'mongoose';

const Schema = mongoose.Schema;

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

const costItemSchema = new Schema({
  descricaoConta: { type: String, default: '' },
  prazoMedioPagamentoDias: { type: Number, default: 30 },
  custoPrevisto: { type: Number, default: 0 },
  dataFatoGerador: { type: String, default: getTodayIsoDate },
  numeroRepeticoes: { type: Number, default: 1 },
}, { _id: false });

const revenueItemSchema = new Schema({
  bm: { type: String, default: '' },
  dataApresentacaoBM: { type: String, default: getTodayIsoDate },
  valorBM_ROB: { type: Number, default: 0 },
  prazoAvaliacaoAprovacaoDias: { type: Number, default: 0 },
  prazoEmissaoDocumentoELiberacaoNF_Dias: { type: Number, default: 0 },
  prazoMedioRecebimentoDias: { type: Number, default: 30 },
}, { _id: false });

const priceSimulationSchema = new Schema({
  valorFinanciado: { type: Number, default: 0 },
  prazoMeses: { type: Number, default: 12 },
  taxaAnualCET: { type: Number, default: 12 },
}, { _id: false });

const financialCycleVersionSchema = new Schema({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  others: { type: Schema.Types.Mixed, default: {} },
  parameters: {
    taxaJurosMes: { type: Number, default: 2 },
    taxaAplicacaoMes: { type: Number, default: 1 },
    fatorROL: { type: Number, default: 0.8575 },
  },
  costs: { type: [costItemSchema], default: () => ([{}]) },
  revenues: { type: [revenueItemSchema], default: () => ([{}]) },
  priceSimulation: { type: priceSimulationSchema, default: () => ({}) },
  interactionNotes: { type: [Schema.Types.Mixed], default: [] },
}, { timestamps: true });

export default mongoose.model('FinancialCycleVersion', financialCycleVersionSchema);

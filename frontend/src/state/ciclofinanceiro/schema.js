function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultCostItem(index = 1) {
  return {
    descricaoConta: `Conta ${index}`,
    prazoMedioPagamentoDias: 30,
    custoPrevisto: 0,
    dataFatoGerador: getTodayIsoDate(),
    numeroRepeticoes: 1,
  };
}

export function createDefaultRevenueItem(index = 1) {
  return {
    bm: `BM ${index}`,
    dataApresentacaoBM: getTodayIsoDate(),
    valorBM_ROB: 0,
    prazoAvaliacaoAprovacaoDias: 0,
    prazoEmissaoDocumentoELiberacaoNF_Dias: 0,
    prazoMedioRecebimentoDias: 30,
  };
}

export function createDefaultVersion() {
  return {
    _id: null,
    title: '',
    description: '',
    others: {
      linkCostPlanningToCycle: false,
    },
    parameters: {
      taxaJurosMes: 2,
      taxaAplicacaoMes: 1,
      fatorROL: 0.8575,
    },
    costs: [createDefaultCostItem(1)],
    revenues: [createDefaultRevenueItem(1)],
    priceSimulation: {
      valorFinanciado: 0,
      prazoMeses: 12,
      taxaAnualCET: 12,
    },
    interactionNotes: [],
  };
}

export function getInitialState() {
  return {
    _id: null,
    type: 'ciclofinanceiro',
    owner: '',
    business: {
      _id: '',
      client: '',
      title: '',
      date: '',
    },
    accountControlMatrix: null,
    date: getTodayIsoDate(),
    title: '',
    description: '',
    consolidated: null,
    access: [],
    versions: [createDefaultVersion()],
    selectedVersionIndex: 0,
    derived: {},
  };
}

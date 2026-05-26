import { addRevenueItem, setAccountControlMatrix, setCostPlanningLink } from './mutations.js';

function createStateWithRevenues(revenues) {
  return {
    versions: [
      {
        revenues: [...revenues],
      },
    ],
    selectedVersionIndex: 0,
  };
}

function createStateWithCostVersion() {
  return {
    date: '2026-01-15',
    business: { date: '2026-01-15' },
    accountControlMatrix: null,
    versions: [
      {
        others: { linkCostPlanningToCycle: false },
        costs: [
          {
            descricaoConta: 'Conta 1',
            prazoMedioPagamentoDias: 30,
            custoPrevisto: 0,
            dataFatoGerador: '2026-01-01',
            numeroRepeticoes: 1,
          },
        ],
      },
    ],
    selectedVersionIndex: 0,
  };
}

describe('ciclofinanceiro mutations', () => {
  it('deve copiar valor e prazos do BM anterior ao adicionar novo BM', () => {
    const state = createStateWithRevenues([
      {
        bm: 'BM 1',
        dataApresentacaoBM: '2026-01-10',
        valorBM_ROB: 150000,
        prazoAvaliacaoAprovacaoDias: 12,
        prazoEmissaoDocumentoELiberacaoNF_Dias: 5,
        prazoMedioRecebimentoDias: 30,
      },
    ]);

    addRevenueItem(state);

    const added = state.versions[0].revenues[1];
    expect(added.bm).toBe('BM 2');
    expect(added.dataApresentacaoBM).toBe('2026-02-10');
    expect(added.valorBM_ROB).toBe(150000);
    expect(added.prazoAvaliacaoAprovacaoDias).toBe(12);
    expect(added.prazoEmissaoDocumentoELiberacaoNF_Dias).toBe(5);
    expect(added.prazoMedioRecebimentoDias).toBe(30);
  });

  it('deve avançar data em um mês respeitando fim de mês', () => {
    const state = createStateWithRevenues([
      {
        bm: 'BM 1',
        dataApresentacaoBM: '2026-01-31',
        valorBM_ROB: 90000,
        prazoAvaliacaoAprovacaoDias: 8,
        prazoEmissaoDocumentoELiberacaoNF_Dias: 4,
        prazoMedioRecebimentoDias: 20,
      },
    ]);

    addRevenueItem(state);

    const added = state.versions[0].revenues[1];
    expect(added.dataApresentacaoBM).toBe('2026-02-28');
  });
  it('deve preencher custos a partir da previsao mensal ao vincular ao ciclo financeiro', () => {
    const state = createStateWithCostVersion();
    setAccountControlMatrix(state, {
      matrix: {
        startMonth: 1,
        duration: 3,
        values: {
          A100: [1000, 1200, 1400],
          B200: [300, 0, 100],
        },
      },
      referenceDate: '2026-01-10',
    });

    setCostPlanningLink(state, true);

    const costs = state.versions[0].costs;
    expect(costs).toHaveLength(3);
    expect(costs[0].dataFatoGerador).toBe('2026-01-01');
    expect(costs[1].dataFatoGerador).toBe('2026-02-01');
    expect(costs[2].dataFatoGerador).toBe('2026-03-01');
    expect(costs[0].custoPrevisto).toBe(1300);
    expect(costs[1].custoPrevisto).toBe(1200);
    expect(costs[2].custoPrevisto).toBe(1500);
  });

  it('nao deve sobrescrever custos quando o vinculo estiver desativado', () => {
    const state = createStateWithCostVersion();
    const previousCosts = JSON.parse(JSON.stringify(state.versions[0].costs));

    setAccountControlMatrix(state, {
      matrix: {
        startMonth: 1,
        duration: 2,
        values: { A100: [500, 600] },
      },
      referenceDate: '2026-01-10',
    });

    expect(state.versions[0].costs).toEqual(previousCosts);
  });
});

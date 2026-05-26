import { runCalculations } from './calculator.js';

function createState(overrides = {}) {
  return {
    versions: [
      {
        parameters: {
          taxaJurosMes: 0,
          taxaAplicacaoMes: 0,
          fatorROL: 0.8575,
        },
        costs: [
          {
            descricaoConta: 'Mao de obra',
            prazoMedioPagamentoDias: 30,
            custoPrevisto: 100,
            dataFatoGerador: '2026-01-01',
            numeroRepeticoes: 2,
          },
        ],
        revenues: [
          {
            bm: 'BM 1',
            dataApresentacaoBM: '2026-01-01',
            valorBM_ROB: 300,
            prazoAvaliacaoAprovacaoDias: 10,
            prazoEmissaoDocumentoELiberacaoNF_Dias: 5,
            prazoMedioRecebimentoDias: 15,
          },
        ],
        priceSimulation: {
          valorFinanciado: 12000,
          prazoMeses: 12,
          taxaAnualCET: 12,
        },
      },
    ],
    selectedVersionIndex: 0,
    ...overrides,
  };
}

describe('ciclofinanceiro calculator', () => {
  it('deve expandir custos e receitas e gerar fluxo diario', () => {
    const state = createState();

    const derived = runCalculations(state);

    expect(derived.expandedCosts).toHaveLength(2);
    expect(derived.expandedCosts[0].date).toBe('2026-01-01');
    expect(derived.expandedCosts[1].date).toBe('2026-01-31');

    expect(derived.expandedRevenues).toHaveLength(1);
    expect(derived.expandedRevenues[0].date).toBe('2026-01-31');
    expect(derived.expandedRevenues[0].rol).toBeCloseTo(257.25, 2);

    expect(derived.dailyFlow.length).toBeGreaterThan(0);
    expect(derived.flowPeriod.startDate).toBe('2026-01-01');
    expect(derived.flowPeriod.endDate).toBe('2026-01-31');
  });

  it('deve calcular resumo consolidado com formulas da planilha', () => {
    const state = createState();

    const derived = runCalculations(state);
    const summary = derived.summary;

    expect(summary.ROB).toBeCloseTo(300, 6);
    expect(summary.ROL).toBeCloseTo(257.25, 6);
    expect(summary.CUSTOS).toBeCloseTo(200, 6);
    expect(summary.MC_MB).toBeCloseTo(57.25, 6);
    expect(summary.MC_MB_percent).toBeCloseTo(57.25 / 257.25, 6);

    expect(summary.CUSTOS_ponderado).toBeCloseTo(200, 6);
    expect(summary.novaReceitaROB).toBeCloseTo(200 / 0.8575, 6);
    expect(summary.novaReceitaROL).toBeCloseTo(300, 4);

    expect(derived.saleTotal).toBeCloseTo(summary.novaReceitaROB, 6);
    expect(derived.pricingTotal).toBeCloseTo(summary.novaReceitaROB, 6);
  });

  it('deve calcular custo financeiro quando houver gap negativo', () => {
    const state = createState({
      versions: [
        {
          parameters: {
            taxaJurosMes: 3,
            taxaAplicacaoMes: 2,
            fatorROL: 1,
          },
          costs: [
            {
              descricaoConta: 'Custo inicial',
              prazoMedioPagamentoDias: 30,
              custoPrevisto: 100,
              dataFatoGerador: '2026-01-01',
              numeroRepeticoes: 1,
            },
          ],
          revenues: [
            {
              bm: 'BM 1',
              dataApresentacaoBM: '2026-01-01',
              valorBM_ROB: 200,
              prazoAvaliacaoAprovacaoDias: 2,
              prazoEmissaoDocumentoELiberacaoNF_Dias: 0,
              prazoMedioRecebimentoDias: 0,
            },
          ],
          priceSimulation: {
            valorFinanciado: 0,
            prazoMeses: 1,
            taxaAnualCET: 0,
          },
        },
      ],
      selectedVersionIndex: 0,
    });

    const derived = runCalculations(state);

    expect(derived.totalCustoFinanceiro).toBeGreaterThan(0);
    expect(derived.totalCustoOportunidade).toBeGreaterThan(0);
    expect(derived.summary.CUSTOS_ponderado).toBeCloseTo(100 + derived.totalCustoFinanceiro, 6);
  });

  it('deve calcular simulacao Price corretamente', () => {
    const state = createState();

    const derived = runCalculations(state);
    const price = derived.priceSimulation;

    expect(price.taxaMensal).toBeCloseTo(Math.pow(1.12, 1 / 12) - 1, 8);
    expect(price.prestacao).toBeGreaterThan(1000);
    expect(price.rendaMinima).toBe(Math.ceil(price.prestacao / 0.25));
    expect(price.table).toHaveLength(12);
    expect(price.table[0].parcela).toBe(1);
    expect(price.table[11].saldoDevedor).toBeCloseTo(0, 6);
  });
});

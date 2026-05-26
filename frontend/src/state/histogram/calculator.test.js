import { runCalculations, parseTypeHours, costWithOvertime } from './calculator.js';
import { getInitialState } from './schema.js';

function createState() {
  const state = getInitialState();
  const version = state.versions[state.selectedVersionIndex];
  // Atalhos para os objetos da versao selecionada
  state.grid = version.grid;
  state.costs = version.costs;
  return state;
}

describe('Core Calculator: runCalculations', () => {

  it('should return all zeros for an initial empty state', () => {
    // Arrange
    const initialState = createState();

    // Act
    const derived = runCalculations(initialState);

    // Assert
    expect(derived.laborTotal).toBe(0);
    expect(derived.logisticsTotal).toBe(0);
    expect(derived.otherCostsTotal).toBe(0);
    expect(derived.grandTotal).toBe(0);
    expect(derived.saleTotal).toBe(0);
  });

  it('should calculate labor cost correctly for a single CLT worker', () => {
    // Arrange
    const state = createState();
    state.grid.columns.push({ id: 1, typeHours: 'DU9', date: '2023-01-01' });
    state.grid.rows['Engenheiro'] = {
      regime: 'CLT',
      extras: {},
      data: { '1_D': 1 } // 1 engenheiro no dia
    };
    state.costs.rates['Engenheiro'] = { month: 1910 }; // R$ 10/hora

    // Act
    const derived = runCalculations(state);

    // Assert
    const expectedChargesPct = state.costs.laborChargesPct / 100;
    const expectedCharges = 95 * expectedChargesPct;
    const expectedTotal = 95 + expectedCharges;
    // Custo: 8 horas * R$ 10/h  + 1 hora extra * R$ 15/h = R$ 95
    // Encargos: seguem a tabela configurada no estado inicial
    expect(derived.laborBreakdown[0].cost).toBeCloseTo(95);
    expect(derived.laborBreakdown[0].charges).toBeCloseTo(expectedCharges);
    expect(derived.laborTotal).toBeCloseTo(expectedTotal);
    expect(derived.directCost).toBeCloseTo(expectedTotal);
  });

  it('should skip labor charges when the function is an estagiario', () => {
    const state = createState();
    state.grid.columns.push({ id: 1, typeHours: 'DU9', date: '2023-01-01' });
    state.grid.rows['ESTAGIARIO'] = {
      regime: 'CLT',
      extras: {},
      data: { '1_D': 1 }
    };
    state.costs.rates['ESTAGIARIO'] = { month: 1910 };

    const derived = runCalculations(state);

    expect(derived.laborBreakdown[0].charges).toBeCloseTo(0);
    expect(derived.laborBreakdown[0].total).toBeCloseTo(95);
    expect(derived.directCost).toBeCloseTo(95);
  });

  it('should calculate labor cost correctly for a PJ worker (2x rate)', () => {
    // Arrange
    const state = createState();
    state.grid.columns.push({ id: 1, typeHours: 'DU9', date: '2023-01-01' });
    state.grid.rows['Engenheiro'] = {
      regime: 'PJ', // A principal mudança
      extras: {},
      data: { '1_D': 1 }
    };
    state.costs.rates['Engenheiro'] = { month: 1910 }; // R$ 10/h (CLT), então R$ 20/h (PJ)

    // Act
    const derived = runCalculations(state);

    // Assert
    // Custo: 8 horas * R$ 20/h + 1 hora extra * R$ 30/h = R$ 190
    // Encargos: N/A para PJ
    // Total: R$ 190
    expect(derived.laborBreakdown[0].cost).toBeCloseTo(190);
    expect(derived.laborBreakdown[0].charges).toBeCloseTo(0);
    expect(derived.laborTotal).toBeCloseTo(190);
  });

  it('should treat PJ labor as third-party (indirect) cost', () => {
    // Arrange
    const state = createState();
    state.costs.pis_tax = 0; // evita que o crÇ©dito altere a base de comparaÇõÇœo
    state.grid.columns.push({ id: 1, typeHours: 'DU9', date: '2023-01-01' });
    state.grid.rows['Engenheiro'] = {
      regime: 'PJ',
      extras: {},
      data: { '1_D': 1 },
    };
    state.costs.rates['Engenheiro'] = { month: 1910 }; // 10/h CLT => 20/h PJ

    // Act
    const derived = runCalculations(state);

    // Assert
    expect(derived.directCostGross).toBe(0);
    expect(derived.directCost).toBe(0);
    expect(derived.indirectCostGross).toBeCloseTo(190, 1);
    expect(derived.indirectCost).toBeCloseTo(190, 1);
    expect(derived.pisBreakdown.directBase).toBe(0);
    expect(derived.pisBreakdown.indirectBase).toBeCloseTo(190, 1);
  });

  it('should calculate other costs correctly', () => {
    // Arrange
    const state = createState();
    state.costs.otherCosts.push({ id: 'oc1', qty: 2, unitPrice: 150 }); // 2 * 150 = 300
    state.costs.otherCosts.push({ id: 'oc2', qty: 1, unitPrice: 50 });  // 1 * 50  = 50

    // Act
    const derived = runCalculations(state);

    // Assert
    expect(derived.otherCostsTotal).toBe(350);
    expect(derived.directCost).toBe(350);
    expect(derived.grandTotal).toBe(350);
  });

  it('should include rateio inside other costs totals and pis base', () => {
    const state = createState();
    state.costs.pis_tax = 0;
    state.costs.rateio = [{ id: 'rt1', description: 'Rateio geral', value: 100 }];

    const derived = runCalculations(state);
    expect(derived.otherCostsTotal).toBe(100);
    expect(derived.directCost).toBe(100);
    expect(derived.pisBreakdown.otherCosts).toBe(0); // rateio sem palavra-chave não entra na base recuperável
  });

  // it('should calculate saleTotal correctly with BDI', () => {
  //   // Arrange
  //   const state = createState();
  //   state.costs.pis_tax = 0.001; // Apenas para não atrapalhar o teste com o valor padrão
  //   // Custo Direto (Mão de Obra + Outros)
  //   state.grid.columns.push({ id: 1, typeHours: 'DU9', date: '2023-01-01' });
  //   state.grid.rows['Técnico'] = { regime: 'CLT', extras: {}, data: { '1_D': 1 } };
  //   state.costs.rates['Técnico'] = { month: 1910 }; // Custo M.O. = 90
  //   state.costs.otherCosts.push({ id: 'oc1', qty: 1, unitPrice: 10 }); // Custo Outros = 10
  //   // Custo Indireto (Logística)
  //   state.costs.rowLog['Técnico'] = { food: { days: 1, daily: 50 } }; // Custo Log = 50

  //   state.costs.bdi.isq = [{ label: 'Lucro', value: 20 }]; // BDI ISQ = 20%
  //   state.costs.bdi.ter = [{ label: 'Adm', value: 10 }];   // BDI TER = 10%

  //   // Act
  //   const derived = runCalculations(state);

  //   // Assert
  //   // directCost = (95 + 65.55) (labor+charges) + 10 (other) = 170.55
  //   // indirectCost = 50 (logistics)
  //   // bdiIsqValue = 170.55 * 20% = 34.11
  //   // bdiTerValue = 50 * 10% = 5
  //   // saleTotal = directCost + indirectCost + bdiIsqValue + bdiTerValue
  //   // saleTotal = 170.55 + 50 + 34.11 + 5 = 259.66
  //   expect(derived.directCost).toBeCloseTo(170.55);
  //   expect(derived.indirectCost).toBe(50);
  //   expect(derived.bdiIsqValue).toBeCloseTo(34.11);
  //   expect(derived.bdiTerValue).toBe(5);
  //   expect(derived.saleTotal).toBeCloseTo(259.66);
  // });

  it('should multiply saleTotal by the number of days when mode is daily', () => {
    const state = createState();
    state.costs.otherCosts.push({ id: 'oc1', qty: 1, unitPrice: 100 });
    state.versions[state.selectedVersionIndex].pricing = { mode: 'daily', dailyCount: 3 };

    const derived = runCalculations(state);
    expect(derived.saleTotal).toBeCloseTo(100);
    expect(derived.pricingMode).toBe('daily');
    expect(derived.pricingDays).toBe(3);
    expect(derived.pricingTotal).toBeCloseTo(300);
  });

  it('should parse typeHours correctly and fallback to defaults', () => {
    expect(parseTypeHours('DU9')).toEqual({ type: 'DU', hours: 9 });
    expect(parseTypeHours('SAB10')).toEqual({ type: 'SAB', hours: 10 });
    expect(parseTypeHours('DOM/FER12')).toEqual({ type: 'DOM/FER', hours: 12 });
    // Casos inválidos → padrão DU9
    expect(parseTypeHours('INVALID')).toEqual({ type: 'DU', hours: 9 });
    expect(parseTypeHours(null)).toEqual({ type: 'DU', hours: 9 });
  });

  it('should calculate costWithOvertime correctly across all types and shifts', () => {
    // DU - Dia
    expect(costWithOvertime(9, 'DU', 'D', 10)).toBeCloseTo(95); // 8*10 + 1*15
    // SAB - Noite (1.8 base mult)
    expect(costWithOvertime(9, 'SAB', 'N', 10)).toBeCloseTo(8 * 10 * 1.8 + 1 * 10 * 2.0);
    // DOM/FER - Dia
    expect(costWithOvertime(9, 'DOM/FER', 'D', 10)).toBeCloseTo(8 * 10 * 2.0 + 1 * 10 * 2.4);
    // Tipo inexistente → fallback para baseMult = 1
    expect(costWithOvertime(9, 'X', 'D', 10)).toBeCloseTo(90);
  });

  // it('should handle multiple columns and both day/night shifts correctly', () => {
  //   const state = createState();
  //   state.grid.columns.push({ id: 1, typeHours: 'DU9' });
  //   state.grid.columns.push({ id: 2, typeHours: 'SAB10' });

  //   state.grid.rows['Técnico'] = {
  //     regime: 'CLT',
  //     extras: {},
  //     data: { '1_D': 1, '2_N': 2 } // 1 de dia (DU9) + 2 à noite (SAB10)
  //   };
  //   state.costs.rates['Técnico'] = { month: 1910 };

  //   const derived = runCalculations(state);
  //   // Apenas verificar se há soma coerente (sem quebrar)
  //   expect(derived.laborBreakdown[0].hours).toBe(29); // 9 + 20
  //   expect(derived.laborBreakdown[0].total).toBeGreaterThan(0);
  //   expect(derived.laborTotal).toBe(derived.laborBreakdown[0].total);
  // });


  // it('should calculate full logistics costs correctly', () => {
  //   const state = createState();
  //   state.costs.rowLog['Equipe'] = {
  //     veh: { days: 2, daily: 100, kmPerDay: 50, consumption: 10, fuelPrice: 5 },
  //     trans: {
  //       plane: { enabled: true, go: 1000, back: 1000 },
  //       bus: { enabled: true, go: 100, back: 100 },
  //       car: { enabled: true, days: 1, daily: 200, kmGo: 100, kmBack: 100, consumption: 10, fuelPrice: 5 },
  //       uber: { enabled: true, go: 30, back: 30 }
  //     },
  //     lod: { days: 2, daily: 150 },
  //     food: { days: 2, daily: 50 },
  //   };

  //   const derived = runCalculations(state);

  //   // Checagem aproximada
  //   expect(derived.logisticsBreakdown[0].vSub).toBeGreaterThan(0);
  //   expect(derived.logisticsBreakdown[0].transSub).toBeGreaterThan(0);
  //   expect(derived.logisticsBreakdown[0].lSub).toBe(300);
  //   expect(derived.logisticsBreakdown[0].fSub).toBe(100);
  //   expect(derived.logisticsTotal).toBeCloseTo(
  //     derived.logisticsBreakdown[0].vSub +
  //     derived.logisticsBreakdown[0].transSub +
  //     400
  //   );
  // });

  it('should not fail when optional fields are missing', () => {
    const state = createState();
    state.grid.columns = [];
    state.grid.rows = {};
    state.costs.rates = {};
    state.costs.rowLog = { 'Equipe': { veh: {}, trans: {}, lod: {}, food: {} } };
    state.costs.otherCosts = [{}];
    state.costs.bdi = { isq: [{}], ter: [{}] };
    const derived = runCalculations(state);
    expect(derived.grandTotal).toBe(0);
  });

  // it('should handle multiple BDI entries and empty ones gracefully', () => {
  //   const state = createState();
  //   state.costs.bdi.isq = [{ label: 'Lucro', value: 10 }, { label: 'Admin', value: 5 }];
  //   state.costs.bdi.ter = [{ label: 'Terceiro', value: 3 }, { label: 'Taxa', value: 2 }];
  //   const result = runCalculations(state);
  //   expect(result.bdiIsqPercentage).toBe(15);
  //   expect(result.bdiTerPercentage).toBe(5);
  // });

  it('should sum totals across multiple functions correctly', () => {
    const state = createState();
    state.grid.columns.push({ id: 1, typeHours: 'DU9' });
    state.grid.rows['Engenheiro'] = { regime: 'CLT', data: { '1_D': 1 } };
    state.grid.rows['Técnico'] = { regime: 'PJ', data: { '1_D': 1 } };
    state.costs.rates['Engenheiro'] = { month: 1910 };
    state.costs.rates['Técnico'] = { month: 1910 };

    const derived = runCalculations(state);
    const sum = derived.laborBreakdown.reduce((a, b) => a + b.total, 0);
    expect(derived.laborTotal).toBeCloseTo(sum);
  });

  it('should not apply overtime when worker hours <= 8', () => {
    const state = createState();
    state.grid.columns.push({ id: 1, typeHours: 'DU8' });
    state.grid.rows['Técnico'] = { regime: 'CLT', data: { '1_D': 1 } };
    state.costs.rates['Técnico'] = { MONTH: 1910 }; // R$10/h

    const derived = runCalculations(state);
    expect(derived.laborBreakdown[0].cost).toBeCloseTo(8 * 10);
  });

  describe('Core Calculator: impostos e taxas adicionais', () => {
    it('should apply portalTax correctly when provided', () => {
      // Arrange
      const state = createState();
      // Setup base para ter um grandTotal > 0
      state.grid.columns.push({ id: 1, typeHours: 'DU9', date: '2023-01-01' });
      state.grid.rows['Engenheiro'] = {
        regime: 'CLT',
        extras: {},
        data: { '1_D': 1 },
      };
      state.costs.rates['Engenheiro'] = { MONTH: 1910 }; // ~R$95 + encargos = ~R$160.55

      // Define taxa do portal (10%)
      state.costs.portal_tax = 10;

      // Act
      const derived = runCalculations(state);

      // Assert
      // PortalBase = directCost + indirectCost + bdiIsqValue + bdiTerValue
      const expectedPortalBase = derived.directCost + derived.indirectCost + derived.bdiIsqValue + derived.bdiTerValue;
      const expectedPortalCost = expectedPortalBase * 0.10;
      expect(derived.portalTax).toBe(10);
      expect(derived.portalCost).toBeCloseTo(expectedPortalCost, 2);
      expect(derived.saleTotal).toBeCloseTo(expectedPortalBase + derived.portalCost, 2);
    });

    // it('should apply pisTax correctly when provided (itens elegiveis)', () => {
    //   // Arrange
    //   const state = createState();
    //   // Criar custo indireto elegivel (PJ passa a ser terceiros)
    //   state.grid.columns.push({ id: 1, typeHours: 'DU8', date: '2023-01-01' });
    //   state.grid.rows['Tecnico'] = { regime: 'PJ', extras: {}, data: { '1_D': 1 } };
    //   state.costs.rates['Tecnico'] = { month: 1910 }; // 10/h CLT => 20/h PJ
    //   // Criar custo indireto elegivel (transporte aereo)
    //   state.costs.rowLog['Tecnico'] = { trans: { plane: { enabled: true, go: 100, back: 100 } } }; // 200
    //   // Definir taxa PIS de 1.65%
    //   state.costs.pis_tax = 1.65;

    // // Act
    // const derived = runCalculations(state);

    // // Assert
    // // Base indireta: MO PJ (160, sem encargos) + deslocamento (200) => 360 => credito indireto 5.94
    // // Base direta (outros custos) = 0 => credito direto = 0
    // expect(derived.pisTax).toBe(1.65);
    // expect(derived.pisRec).toBeCloseTo(5.94, 2);
    // expect(derived.pisBreakdown.directBase).toBe(0);
    // expect(derived.pisBreakdown.creditDirect).toBe(0);
    // expect(derived.pisBreakdown.indirectBase).toBeCloseTo(360, 1);
    // expect(derived.pisBreakdown.creditIndirect).toBeCloseTo(5.94, 2);
    // expect(derived.directCost).toBe(0);
    // expect(derived.indirectCost).toBeCloseTo(354.06, 2);
    //   expect(derived.saleTotal).toBeCloseTo(derived.directCost + derived.indirectCost + derived.bdiIsqValue + derived.bdiTerValue + derived.portalCost, 2);
    // });

    // it('should default pisTax to 9.5% when not defined', () => {
    //   // Arrange
    //   const state = createState();
    //   // Custo indireto elegivel
    //   state.costs.rowLog['Tecnico'] = { trans: { plane: { enabled: true, go: 50, back: 50 } } }; // 100
    //   delete state.costs.pis_tax; // garantir ausencia

    //   // Act
    //   const derived = runCalculations(state);

    //   // Assert
    //   // pisTax default = 9.5%
    //   // pisRec = 100 * 0.095 = 9.5 (base indireta elegivel)
    //   expect(derived.pisTax).toBe(9.5);
    //   expect(derived.pisRec).toBeCloseTo(9.5, 2);
    // });

    it('should not apply portalCost if portalTax is zero or missing', () => {
      // Arrange
      const state = createState();
      // Gerar algum custo
      state.grid.columns.push({ id: 1, typeHours: 'DU9', date: '2023-01-01' });
      state.grid.rows['Engenheiro'] = {
        regime: 'CLT',
        extras: {},
        data: { '1_D': 1 },
      };
      state.costs.rates['Engenheiro'] = { month: 1910 };
      delete state.costs.portal_tax;

      // Act
      const derived = runCalculations(state);

      // Assert
      expect(derived.portalTax).toBe(0);
      expect(derived.portalCost).toBe(0);
    });
  });

  // describe('Core Calculator: Margin Calculation', () => {
  //   it('should calculate marginPct correctly based on costs and sale total', () => {
  //     // Arrange
  //     const state = createState();
  //     // Para simplificar, vamos zerar taxas que podem interferir no cálculo base
  //     state.costs.pis_tax = 0.001;
  //     state.costs.portal_tax = 0.001;
  //     state.costs.bdi.isq = [];
  //     state.costs.bdi.ter = [];

  //     // Custo Direto (Mão de Obra)
  //     state.grid.columns.push({ id: 1, typeHours: 'DU8' }); // 8h, sem hora extra
  //     state.grid.rows['Técnico'] = { regime: 'CLT', extras: {}, data: { '1_D': 1 } };
  //     state.costs.rates['Técnico'] = { month: 1910 }; // R$10/h. Custo base = 80. Custo com encargos = 80 * 1.69 = 135.20

  //     // Custo Indireto (Logística)
  //     state.costs.rowLog['Técnico'] = { food: { days: 1, daily: 100 } }; // Custo = 100

  //     // Act
  //     const derived = runCalculations(state);

  //     // Assert
  //     // saleTotal = directCost (135.20) + indirectCost (100) = 235.20
  //     // netRevenue = 235.20 * (1 - 0.1425) = 201.684
  //     // margin = (201.684 - 135.20 - 100) / 201.684 = -0.16519...
  //     expect(derived.marginPct).toBeCloseTo(-0.16519);
  //     expect(derived.TARGET_MARGIN).toBe(0.28); // Verifica se a constante é exposta corretamente
  //   });
  // });

});

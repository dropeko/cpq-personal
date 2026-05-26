import * as mutations from './mutations.js';
import { getInitialState } from './schema.js';

describe('State Mutations', () => {

  let state;

  // A função `beforeEach` é executada antes de cada teste (`it`) neste bloco `describe`.
  // Isso garante que cada teste comece com um estado limpo e isolado.
  beforeEach(() => {
    state = getInitialState();
  });

  // describe('addColumn', () => {
  //   it('should add a new column to the grid', () => {
  //     // Arrange: O estado inicial já está pronto pelo beforeEach.
  //     const initialColumnCount = state.grid.columns.length;

  //     // Act: Executa a mutação que queremos testar.
  //     mutations.addColumn(state);

  //     // Assert: Verifica se o resultado é o esperado.
  //     expect(state.grid.columns.length).toBe(initialColumnCount + 1);
  //     expect(state.grid.nextColId).toBe(2);
  //   });

  //   it('should correctly calculate the date for the new column based on baseDate', () => {
  //     // Arrange
  //     state.grid.baseDate = '2023-10-27';

  //     // Act
  //     mutations.addColumn(state); // Adiciona a primeira coluna
  //     mutations.addColumn(state); // Adiciona a segunda coluna

  //     // Assert
  //     expect(state.grid.columns[0].date).toBe('2023-10-27');
  //     expect(state.grid.columns[1].date).toBe('2023-10-28');
  //   });

  //   it('should correctly calculate the date for the new column based on a Sunday baseDate (DOM/FER)', () => {
  //     // Arrange: 2023-10-29 é um domingo
  //     state.grid.baseDate = '2023-10-29';

  //     // Act
  //     mutations.addColumn(state); // Adiciona a primeira coluna (2023-10-29)

  //     // Assert
  //     expect(state.grid.columns[0].date).toBe('2023-10-29');
  //     expect(state.grid.columns[0].typeHours).toMatch(/^DOM\/FER/);
  //   });

  //   it('should default to DU9 if baseDate is not set (covering line 26 and getDayTypePrefixFromDate for empty date)', () => {
  //     // Arrange
  //     state.grid.baseDate = null; // Garante que baseDate não está definida
  //     state.grid.columns = []; // Limpa colunas para garantir newIndex = 0
  //     state.grid.nextColId = 1;

  //     // Act
  //     mutations.addColumn(state);

  //     // Assert
  //     expect(state.grid.columns.length).toBe(1);
  //     expect(state.grid.columns[0].date).toBe(''); // newDate deve ser vazia
  //     expect(state.grid.columns[0].typeHours).toBe('DU9'); // Deve usar o padrão 'DU'
  //     expect(state.grid.nextColId).toBe(2);
  //   });


  //   it('should handle hours update correctly when calling updateColumnHours', () => {
  //     // Arrange
  //     mutations.addColumn(state); // Adiciona uma coluna para atualizar
  //     const colId = state.grid.columns[0].id;
  //     expect(state.grid.columns[0].typeHours).toBe('DU9'); // Verifica o valor inicial
  //     // Act
  //     mutations.updateColumnHours(state, colId, 10); // Atualiza as horas para 10
  //     // Assert
  //     expect(state.grid.columns[0].typeHours).toBe('DU10'); // Verifica se a atualização foi aplicada
  //   });
  // });

  // describe('applyFunctions', () => {
  //   it('should create rows for the given function names', () => {
  //     // Arrange
  //     const functionNames = ['Engenheiro', 'Técnico'];

  //     // Act
  //     mutations.applyFunctions(state, functionNames);

  //     // Assert
  //     expect(Object.keys(state.grid.rows)).toHaveLength(2);
  //     expect(state.grid.rows['Engenheiro']).toBeDefined();
  //     expect(state.grid.rows['Técnico']).toBeDefined();
  //     expect(state.grid.rows['Analista']).toBeUndefined();
  //   });

  //   it('should initialize default values for each new row', () => {
  //     // Arrange
  //     const functionNames = ['Engenheiro'];

  //     // Act
  //     mutations.applyFunctions(state, functionNames);

  //     // Assert
  //     const engineerRow = state.grid.rows['Engenheiro'];
  //     expect(engineerRow.regime).toBe('CLT');
  //     expect(engineerRow.extras).toEqual({ 'Integracao': 0, 'Mobilizacao': 0, 'Desmobilizacao': 0 });
  //     expect(state.costs.rates['Engenheiro']).toEqual({ month: 0 });
  //     expect(state.costs.rowLog['Engenheiro']).toEqual({});
  //   });
  // });

  // describe('removeLastColumn', () => {
  //   it('should remove the last column from the grid', () => {
  //     // Arrange
  //     mutations.addColumn(state);
  //     mutations.addColumn(state);
  //     expect(state.grid.columns.length).toBe(2);

  //     // Act
  //     mutations.removeLastColumn(state);

  //     // Assert
  //     expect(state.grid.columns.length).toBe(1);
  //   });

  //   it('should do nothing if there are no columns', () => {
  //     // Arrange
  //     expect(state.grid.columns.length).toBe(0);

  //     // Act
  //     mutations.removeLastColumn(state);

  //     // Assert
  //     expect(state.grid.columns.length).toBe(0);
  //   });
  // });

  // describe('clearRows', () => {
  //   it('should remove all rows and associated logistics data', () => {
  //     // Arrange
  //     mutations.applyFunctions(state, ['Engenheiro']);
  //     expect(Object.keys(state.grid.rows).length).toBe(1);
  //     expect(Object.keys(state.costs.rowLog).length).toBe(1);

  //     // Act
  //     mutations.clearRows(state);

  //     // Assert
  //     expect(Object.keys(state.grid.rows).length).toBe(0);
  //     expect(Object.keys(state.costs.rowLog).length).toBe(0);
  //   });
  // });

  // describe('updateCell', () => {
  //   it('should update the value of a specific cell', () => {
  //     // Arrange
  //     mutations.applyFunctions(state, ['Técnico']);
  //     mutations.addColumn(state); // colId will be 1

  //     // Act
  //     mutations.updateCell(state, { funcName: 'Técnico', colId: '1_D', value: 8 });

  //     // Assert
  //     expect(state.grid.rows['Técnico'].data['1_D']).toBe(8);
  //   });
  // });

  // describe('updateRowRegime', () => {
  //   it('should update the regime of a specific row', () => {
  //     // Arrange
  //     mutations.applyFunctions(state, ['Analista']);

  //     // Act
  //     mutations.updateRowRegime(state, { funcName: 'Analista', regime: 'PJ' });

  //     // Assert
  //     expect(state.grid.rows['Analista'].regime).toBe('PJ');
  //   });
  // });

  // describe('updateRowExtra', () => {
  //   it('should update an extra value for a specific row', () => {
  //     // Arrange
  //     mutations.applyFunctions(state, ['Gerente']);

  //     // Act
  //     mutations.updateRowExtra(state, { funcName: 'Gerente', extraKey: 'Mobilizacao', value: 16 });

  //     // Assert
  //     expect(state.grid.rows['Gerente'].extras.Mobilizacao).toBe(16);
  //   });
  // });

  // describe('updateRates', () => {
  //   it('should replace the entire rates object', () => {
  //     // Arrange
  //     const newRates = { 'Programador': { month: 5000 } };

  //     // Act
  //     mutations.updateRates(state, newRates);

  //     // Assert
  //     expect(state.costs.rates).toEqual(newRates);
  //   });
  // });

  // describe('updateOtherCosts', () => {
  //   it('should replace the otherCosts array', () => {
  //     // Arrange
  //     const newCosts = [{ id: 'oc-1', itemName: 'Laptop', qty: 2, unitPrice: 4000 }];

  //     // Act
  //     mutations.updateOtherCosts(state, newCosts);

  //     // Assert
  //     expect(state.costs.otherCosts).toEqual(newCosts);
  //   });
  // });

  // describe('updateBdi', () => {
  //   it('should update the items for a specific BDI type', () => {
  //     // Arrange
  //     const bdiItems = [{ label: 'Impostos', value: 18.5 }];

  //     // Act
  //     mutations.updateBdi(state, { bdiType: 'isq', items: bdiItems });

  //     // Assert
  //     expect(state.costs.bdi.isq).toEqual(bdiItems);
  //     expect(state.costs.bdi.ter).toEqual([]); // Ensure other type is not affected
  //   });
  // });

  // describe('updateRowLog', () => {
  //   it('should update the logistics data for a specific function', () => {
  //     // Arrange
  //     const logData = { veh: { days: 10, daily: 150 } };

  //     // Act
  //     mutations.updateRowLog(state, { funcName: 'Motorista', logData });

  //     // Assert
  //     expect(state.costs.rowLog['Motorista']).toEqual(logData);
  //   });
  // });

  describe('updateGeneralLog', () => {
    it('should replace the generalLog items array', () => {
      // Arrange
      const newItems = [{ id: 'gen_1', type: 'plane', label: 'Voo GIG-CNF', subtotal: 1200, meta: {} }];
      state.versions[0].costs.generalLog.items = [{ id: 'old_item' }]; // some initial data

      // Act
      mutations.updateGeneralLog(state, newItems);

      // Assert
      expect(state.versions[0].costs.generalLog.items).toEqual(newItems);
      expect(state.versions[0].costs.generalLog.items.length).toBe(1);
      expect(state.versions[0].costs.generalLog.items[0].id).toBe('gen_1');
    });
  });

  // describe('updateShiftMode', () => {
  //   it('should update the shift mode and clear grid data', () => {
  //     // Arrange
  //     mutations.applyFunctions(state, ['Operador']);
  //     mutations.addColumn(state);
  //     mutations.updateCell(state, { funcName: 'Operador', colId: '1_D', value: 8 });
  //     expect(state.grid.rows['Operador'].data['1_D']).toBe(8);

  //     // Act
  //     mutations.updateShiftMode(state, 'night');

  //     // Assert
  //     expect(state.grid.shiftMode).toBe('night');
  //     expect(state.grid.rows['Operador'].data).toEqual({}); // Data should be cleared
  //   });
  // });

  // describe('updateBaseDate', () => {
  //   it('should update the baseDate in the grid', () => {
  //     // Act
  //     mutations.updateBaseDate(state, '2024-01-01');

  //     // Assert
  //     expect(state.grid.baseDate).toBe('2024-01-01');
  //   });
  // });

  // describe('updateHeaderInfo', () => {
  //   it('should update a top-level property in state', () => {
  //     // Act
  //     mutations.updateHeaderInfo(state, { key: 'title', value: 'Nova Proposta Teste' });

  //     // Assert
  //     expect(state.title).toBe('Nova Proposta Teste');
  //   });

  //   it('should do nothing if the property value is already the same', () => {
  //     // Arrange
  //     state.title = 'Título Existente';

  //     // Act
  //     mutations.updateHeaderInfo(state, { key: 'title', value: 'Título Existente' });

  //     // Assert (o estado não deve ter mudado, mas o teste passa se não houver erro e a linha 113 for coberta)
  //     expect(state.title).toBe('Título Existente');
  //   });
  // });

  // describe('updatePortalTax', () => {
  //   it('should update the portal tax', () => {
  //     // Arrange
  //     const newPortal = 0.02;

  //     // Act
  //     mutations.updatePortalTax(state, newPortal);

  //     // Assert
  //     expect(state.costs.portal_tax).toBe(newPortal);
  //   });
  // });
});
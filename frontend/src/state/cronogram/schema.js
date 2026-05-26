import {
  calculateLaborChargesTotal,
  cloneDefaultLaborChargesItems,
} from '../../utils/laborCharges.js';

/**
 * Funcao que retorna a data em formato de string YYYY-MM-DD
 * @returns {string}
 */
function getTodayIsoDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getInitialState() {
  const laborChargesItems = cloneDefaultLaborChargesItems();
  return {
    _id: null,
    type: '',
    owner: '',
    business: {
      _id: '',
      client: '',
      title: '',
      executionPlace: ''
    },
    date: getTodayIsoDate(),
    description: '',
    consolidated: false,
    access: [],
    versions: [{
      _id: null,
      title: '',
      description: '',
      others: {},
      pricing: {
        mode: 'fixed',
        dailyCount: 1,
      },
      interactionNotes: [],
      grid: {
        baseDate: getTodayIsoDate(),
        hoursPerDay: 8,
        durationMode: 'max', // 'sum' | 'max'
        taskColWidth: 420,
        cols: [], // [{ id, role, regime }]
        rows: [], // [{ id, name, place, stage, predecessor }]
        cellDays: {}, // { [rowId]: { [colId]: number } }
        nextColId: 1,
        nextRowId: 1,
      },
      costs: {
        laborChargesPct: calculateLaborChargesTotal(laborChargesItems),
        laborChargesItems,
        rates: {},
        otherCosts: [],
        bdi: { isq: [], ter: [] },
        pis_tax: 9.5,
        portal_tax: 0,
        rowLog: {},
        generalLog: {
          items: []
        },
        rateio: [],
      }
    }],
    selectedVersionIndex: 0,
    derived: {},
  };
}

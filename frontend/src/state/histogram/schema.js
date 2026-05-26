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

/**
 * @typedef {object} HistogramMeta
 * @property {string} _id
 * @property {string} title
 * @property {string} owner
 * @property {string} client
 * @property {string} date
 * @property {Array<string>} access
 * @property {Array<string>} versions // Array of HistogramVersion IDs
 */

/**
 * @typedef {object} HistogramVersion
 * @property {string} _id
 * @property {string} description
 * @property {object} grid
 * @property {object} costs
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} AppState
 * @property {HistogramMeta} meta
 * @property {Array<HistogramVersion>} versions
 * @property {number} selectedVersionIndex // or selectedVersionId
 * @property {DerivedCalculations} derived
 */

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
        shiftMode: 'day',
        additional: 'none',
        extrasVisibility: {
          integracao: false,
          mobilizacao: false,
          desmobilizacao: false,
        },
        funcColWidth: 220,
        zoom: 100,
        columns: [],
        nextColId: 1,
        rows: {},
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
    selectedFuncNames: [],
    derived: {},
  };
}

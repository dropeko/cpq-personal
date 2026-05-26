/**
 * Funcao que retorna a data em formato de string YYYY-MM-DD
 * @returns {string}
 */
function getTodayIsoDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * @typedef {object} QqpSimplificadaVersion
 * @property {string|null} _id
 * @property {string} title
 * @property {string} description
 * @property {object} others
 * @property {object} labor
 * @property {number} labor.baseSalary
 * @property {number} labor.chargesPct
 * @property {object} logistics
 * @property {number} logistics.lodging
 * @property {number} logistics.vehicleRental
 * @property {number} logistics.transfer
 * @property {number} logistics.food
 * @property {number} logistics.fuel
 * @property {object} supplies
 * @property {number} supplies.consumables
 * @property {number} supplies.lifeInsurance
 * @property {number} supplies.epi
 * @property {number} supplies.aso
 * @property {number} supplies.healthPlan
 * @property {object} bdi
 * @property {number} bdi.isqPct
 * @property {number} bdi.thirdPct
 * @property {Array<object>} interactionNotes
 */

export function createDefaultRow() {
  return {
    code: '',
    description: '',
    labor: {
      baseSalary: 0,
      chargesPct: 69,
    },
    logistics: {
      lodging: 0,
      vehicleRental: 0,
      fuel: 0,
      transfer: 0,
      food: 0,
    },
    supplies: {
      consumables: 0,
      lifeInsurance: 1,
      epi: 15,
      aso: 3.56,
      healthPlan: 19,
    },
    bdi: {
      isqPct: 59,
      thirdPct: 40,
    },
  };
}

export function getInitialState() {
  return {
    _id: null,
    type: 'qqpsimplificada',
    owner: '',
    business: {
      _id: '',
      client: '',
      title: ''
    },
    date: getTodayIsoDate(),
    description: '',
    consolidated: null,
    access: [],
    versions: [{
      _id: null,
      title: '',
      description: '',
      others: {},
      rows: [createDefaultRow()],
      interactionNotes: [],
    }],
    selectedVersionIndex: 0,
    derived: {},
  };
}

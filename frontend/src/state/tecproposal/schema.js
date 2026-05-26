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
 * @typedef {object} TecProposalMeta
 * @property {string} _id
 * @property {string} type
 * @property {string} owner
 * @property {object} business
 * @property {string} business._id
 * @property {string} business.client
 * @property {string} business.title
 * @property {string} date
 * @property {string} description
 * @property {string|null} consolidated
 * @property {Array<string>} access
 * @property {Array<TecProposalVersion>} versions
 */

/**
 * @typedef {object} TecProposalVersion
 * @property {string|null} _id
 * @property {string} title
 * @property {string} description
 * @property {object} others
 * @property {number|null} num
 * @property {object} requester
 * @property {string} requester.name
 * @property {string} requester.email
 * @property {string} requester.telephone
 * @property {object} team
 * @property {object} team.analyst
 * @property {string} team.analyst.name
 * @property {string} team.analyst.phone
 * @property {string} team.analyst.email
 * @property {object} team.technician
 * @property {string} team.technician.name
 * @property {string} team.technician.phone
 * @property {string} team.technician.email
 * @property {object} narrative
 * @property {string} narrative.briefDescription
 * @property {string} narrative.serviceDescription
 * @property {string} narrative.objetives
 * @property {string} narrative.scope
 * @property {string} narrative.outOfScope
 * @property {string} narrative.methodology
 * @property {string} narrative.deliverables
 * @property {string} narrative.assumptions
 * @property {object} responsabilities
 * @property {string} responsabilities.provider
 * @property {string} responsabilities.client
 * @property {object} commercial
 * @property {string} commercial.deadline
 * @property {string} commercial.mobilization
 * @property {string} commercial.contract
 * @property {number|null} commercial.workHours
 * @property {number|null} commercial.price
 */

/**
 * @typedef {object} AppState
 * @property {TecProposalMeta} meta
 * @property {Array<TecProposalVersion>} versions
 * @property {number} selectedVersionIndex
 * @property {DerivedCalculations} derived
 */

export function getInitialState() {
  return {
    _id: null,
    type: '',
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
      num: null,
      requester: {
        name: '',
        email: '',
        telephone: ''
      },
      team: {
        analyst: {
          name: '',
          phone: '',
          email: ''
        },
        technician: {
          name: '',
          phone: '',
          email: ''
        }
      },
      narrative: {
        briefDescription: '',
        serviceDescription: '',
        objetives: '',
        scope: '',
        outOfScope: '',
        methodology: '',
        deliverables: '',
        assumptions: ''
      },
      responsabilities: {
        provider: '',
        client: ''
      },
      commercial: {
        deadline: '',
        mobilization: '',
        contract: '',
        workHours: null,
        price: null
      },
      interactionNotes: [],
    }],
    selectedVersionIndex: 0,
  };
}

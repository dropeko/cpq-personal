import { apiService } from './apiService.js';

/**
 * Busca todas as salários disponíveis.
 * @returns {Promise<Array<object>>} Uma lista de salários.
 */
async function getSalaries() {
  try {
    const salariesArray = await apiService.data('/salaries', { method: 'GET' });

    // Transforma array em objeto { role: { month: valor } }
    const salariesObject = {};
    if (Array.isArray(salariesArray)) {
      salariesArray.forEach(item => {
        if (item.role && item.month !== undefined) {
          salariesObject[item.role] = { month: item.month };
        }
      });
    }

    return salariesObject;
  } catch (error) {
    console.error('[dataService] Falha ao buscar salários:', error);
    return {};
  }
}

/**
 * Busca todos os outros custos disponíveis.
 * @returns {Promise<Array<object>>} Uma lista de outros custos.
 */
async function getOtherCosts() {
  try {
    const costs = await apiService.data('/other-costs', { method: 'GET' });
    const otherCostsObject = {};
    if (Array.isArray(costs)) {
      costs.forEach(item => {
        if (item.category) {
          if (!otherCostsObject[item.category]) {
            otherCostsObject[item.category] = [];
          }
          otherCostsObject[item.category].push({
            id: item.id,
            name: item.name,
            price: item.price,
            contaControle: item.contaControle
          });
        }
      });
    }
    return otherCostsObject;
  } catch (error) {
    console.error('[dataService] Falha ao buscar outros custos:', error);
    return [];
  }
}

/**
 * Busca todos os kits disponíveis.
 * @returns {Promise<Array<object>>} Uma lista de kits.
 */
async function getKits() {
  try {
    const kits = await apiService.data('/kits', { method: 'GET' });
    return kits;
  } catch (error) {
    console.error('[dataService] Falha ao buscar kits:', error);
    return [];
  }
}

export const dataService = {
  getSalaries,
  getOtherCosts,
  getKits,
};

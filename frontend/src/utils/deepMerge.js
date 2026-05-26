/**
 * Realiza uma mesclagem profunda (deep merge) entre dois objetos,
 * preservando as propriedades existentes no objeto alvo (`target`)
 * e sobrescrevendo apenas os valores definidos no objeto fonte (`source`).
 *
 * Diferente de uma atribuição rasa ({ ...a, ...b }), esta função percorre
 * recursivamente objetos aninhados, garantindo que novas chaves adicionadas
 * em versões mais recentes do estado inicial sejam mantidas, e apenas os
 * valores fornecidos pelo estado importado sejam atualizados.
 *
 * Arrays e valores primitivos do `source` substituem diretamente os do `target`.
 *
 * @param {object} target - O objeto de destino que será atualizado (ex: estado inicial).
 * @param {object} source - O objeto de origem cujos valores substituirão os do destino (ex: estado importado).
 * @returns {object} O objeto resultante da mesclagem profunda (`target` atualizado).
 *
 * @example
 * const base = { costs: { portal_tax: 0, pis_tax: 9.5 }, settings: { locale: 'pt-BR' } };
 * const imported = { costs: { portal_tax: 2 } };
 *
 * const result = deepMerge(base, imported);
 * // result => { costs: { portal_tax: 2, pis_tax: 9.5 }, settings: { locale: 'pt-BR' } }
 */
export function deepMerge(target, source) {
  for (const key of Object.keys(source)) {
    const value = source[key];
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      if (!target[key]) target[key] = {};
      deepMerge(target[key], value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

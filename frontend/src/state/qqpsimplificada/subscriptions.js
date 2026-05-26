const _subscribers = new Set();

/**
 * Notifica todos os componentes inscritos que o estado mudou.
 * @param {object} currentState - O objeto de estado atual a ser enviado para os inscritos.
 */
export function notify(currentState) {
  const stateClone = structuredClone(currentState);
  for (const callback of _subscribers) {
    callback(stateClone);
  }
}

/**
 * Permite que um componente (View) se inscreva para receber atualizacoes de estado.
 * @param {function} callback - A funcao a ser chamada com o novo estado.
 * @returns {function} Uma funcao para cancelar a inscricao.
 */
export function subscribe(callback) {
  _subscribers.add(callback);
  return () => _subscribers.delete(callback);
}

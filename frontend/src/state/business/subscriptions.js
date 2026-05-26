const _subscribers = new Set();

export function notify(currentState) {
  const stateClone = structuredClone(currentState);
  for (const callback of _subscribers) {
    callback(stateClone);
  }
}

export function subscribe(callback) {
  _subscribers.add(callback);
  return () => _subscribers.delete(callback);
}

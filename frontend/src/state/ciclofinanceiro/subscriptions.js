const _subscribers = new Set();

export function notify(currentState) {
  const snapshot = structuredClone(currentState);
  for (const callback of _subscribers) {
    callback(snapshot);
  }
}

export function subscribe(callback) {
  _subscribers.add(callback);
  return () => _subscribers.delete(callback);
}

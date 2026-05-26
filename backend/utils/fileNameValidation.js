const FORBIDDEN_PATTERN = /[\\/:*?"<>|]/;
const CONTROL_CHARS_PATTERN = /[\u0000-\u001f\u007f]/;

export function assertValidItemName(name) {
  if (typeof name !== 'string') {
    throw new Error('Name must be a string.');
  }

  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Name cannot be empty.');
  }

  if (trimmed === '.' || trimmed === '..') {
    throw new Error('Name is not allowed.');
  }

  if (FORBIDDEN_PATTERN.test(trimmed) || CONTROL_CHARS_PATTERN.test(trimmed)) {
    throw new Error('Name contains forbidden characters.');
  }

  if (trimmed.includes('..')) {
    throw new Error('Name contains invalid path traversal sequence.');
  }

  if (trimmed.length > 255) {
    throw new Error('Name is too long.');
  }

  return trimmed;
}


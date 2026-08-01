export function createApiClient(transport) {
  if (typeof transport !== 'function') {
    throw new TypeError('transport must be a function');
  }

  return {
    async get(path) {
      return transport(path);
    },
  };
}

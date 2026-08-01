export function createApiClient(transport) {
  if (typeof transport !== 'function') {
    throw new TypeError('transport must be a function');
  }

  return {
    async getData(path) {
      const response = await transport(path);

      if (!response || response.ok !== true) {
        throw new Error(`API request failed: ${path}`);
      }

      if (!Object.hasOwn(response, 'data')) {
        throw new Error(`API response has no data: ${path}`);
      }

      return response.data;
    },
  };
}

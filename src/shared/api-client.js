export class ApiResponseError extends Error {
  constructor(message, { path, requestId }) {
    super(message);
    this.name = 'ApiResponseError';
    this.path = path;
    this.requestId = requestId;
  }
}

export function createApiClient(transport) {
  if (typeof transport !== 'function') {
    throw new TypeError('transport must be a function');
  }

  return {
    async getData(path) {
      const response = await transport(path);
      const requestId = response?.meta?.requestId ?? 'unknown';

      if (!response || response.ok !== true) {
        throw new ApiResponseError(`API request failed: ${path}`, {
          path,
          requestId,
        });
      }

      if (!Object.hasOwn(response, 'data')) {
        throw new ApiResponseError(`API response has no data: ${path}`, {
          path,
          requestId,
        });
      }

      return response.data;
    },
  };
}

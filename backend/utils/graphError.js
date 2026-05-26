export class GraphApiError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'GraphApiError';
    this.status = details.status || 500;
    this.code = details.code || 'graph_error';
    this.requestId = details.requestId || null;
    this.url = details.url || null;
    this.raw = details.raw || null;
  }
}

export function mapGraphErrorToHttp(error) {
  if (error instanceof GraphApiError) {
    const status = Number.isFinite(error.status) ? error.status : 502;
    return {
      status: status >= 400 && status < 600 ? status : 502,
      body: {
        error: error.message,
        code: error.code,
        requestId: error.requestId,
      },
    };
  }

  return {
    status: 500,
    body: {
      error: error?.message || 'Unexpected server error',
      code: 'internal_error',
    },
  };
}


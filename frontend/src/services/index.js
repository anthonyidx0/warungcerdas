import { API_BASE_URL, USE_MOCK } from './config.js';
import { createApiAuthService } from './authService.js';
import { createApiBatchService, createApiStockService } from './batchService.js';
import { createHttp } from './http.js';
import { createMockApi } from './mock/mockApi.js';
import { createApiProductService } from './productService.js';
import { createApiRecapService } from './recapService.js';
import { createApiScanService } from './scanService.js';
import { createApiTransactionService } from './transactionService.js';

function createApi() {
  if (USE_MOCK) {
    const scenario = new URLSearchParams(globalThis.location?.search).get('mock');
    return createMockApi({ scenario });
  }
  const http = createHttp(API_BASE_URL);
  return {
    auth: createApiAuthService(http),
    products: createApiProductService(http),
    batches: createApiBatchService(http),
    stock: createApiStockService(http),
    transactions: createApiTransactionService(http),
    recap: createApiRecapService(http),
    scan: createApiScanService(http),
  };
}

export const api = createApi();

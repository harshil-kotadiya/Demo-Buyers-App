import { create, type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { useSettingsStore } from '@/state/settingsStore';

export const apiClient = create();

type LoggedRequestConfig = InternalAxiosRequestConfig & {
  metadata?: {
    requestId: number;
    startedAt: number;
  };
}

let nextRequestId = 1;

function stringify(value: unknown) {
  if (value == null || value === '') return undefined;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function headersToObject(headers: unknown) {
  if (!headers || typeof headers !== 'object') return {};
  if ('toJSON' in headers && typeof headers.toJSON === 'function') {
    return headers.toJSON() as Record<string, unknown>;
  }
  return { ...(headers as Record<string, unknown>) };
}

function redactHeaders(headers: unknown) {
  const result = headersToObject(headers);
  for (const key of Object.keys(result)) {
    if (key.toLowerCase() === 'authorization') {
      result[key] = 'Bearer [redacted]';
    }
  }
  return result;
}

function requestLabel(config: LoggedRequestConfig) {
  const method = config.method?.toUpperCase() ?? 'GET';
  return `${method} ${config.baseURL ?? ''}${config.url ?? ''}`;
}

apiClient.interceptors.request.use((config: LoggedRequestConfig) => {
  const { baseUrl, bearerToken, verboseLogging } = useSettingsStore.getState();
  config.baseURL = baseUrl;
  config.headers = config.headers ?? {};
  if (bearerToken) {
    config.headers.Authorization = `Bearer ${bearerToken}`;
  }
  config.metadata = {
    requestId: nextRequestId,
    startedAt: Date.now(),
  };
  nextRequestId += 1;

  if (verboseLogging) {
    const params = stringify(config.params);
    const body = stringify(config.data);
    console.log(`[AarthikLabs:API:${config.metadata.requestId}] -> ${requestLabel(config)}`);
    if (params) console.log(`[AarthikLabs:API:${config.metadata.requestId}] params`, params);
    console.log(
      `[AarthikLabs:API:${config.metadata.requestId}] headers`,
      stringify(redactHeaders(config.headers)),
    );
    if (body) console.log(`[AarthikLabs:API:${config.metadata.requestId}] body`, body);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const { verboseLogging } = useSettingsStore.getState();
    const config = response.config as LoggedRequestConfig;
    const requestId = config.metadata?.requestId ?? '?';
    const durationMs = config.metadata ? Date.now() - config.metadata.startedAt : undefined;
    if (verboseLogging) {
      console.log(
        `[AarthikLabs:API:${requestId}] <- ${response.status} ${requestLabel(config)}${
          durationMs == null ? '' : ` (${durationMs}ms)`
        }`,
      );
      console.log(`[AarthikLabs:API:${requestId}] response headers`, stringify(response.headers));
      console.log(`[AarthikLabs:API:${requestId}] response body`, stringify(response.data));
    }
    return response;
  },
  (error: AxiosError) => {
    const { verboseLogging } = useSettingsStore.getState();
    const config = error.config as LoggedRequestConfig | undefined;
    const requestId = config?.metadata?.requestId ?? '?';
    const durationMs = config?.metadata ? Date.now() - config.metadata.startedAt : undefined;
    if (verboseLogging) {
      console.log(
        `[AarthikLabs:API:${requestId}] <- ERROR ${config ? requestLabel(config) : 'unknown request'}${
          durationMs == null ? '' : ` (${durationMs}ms)`
        }`,
      );
      console.log(`[AarthikLabs:API:${requestId}] error message`, error.message);
      if (error.response) {
        console.log(`[AarthikLabs:API:${requestId}] error status`, error.response.status);
        console.log(`[AarthikLabs:API:${requestId}] error headers`, stringify(error.response.headers));
        console.log(`[AarthikLabs:API:${requestId}] error body`, stringify(error.response.data));
      }
    }
    return Promise.reject(error);
  },
);

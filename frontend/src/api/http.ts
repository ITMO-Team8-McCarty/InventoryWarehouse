import type { Page } from '../types/product';

export interface ApiFieldError {
  field: string;
  message: string;
}

export class ApiValidationError extends Error {
  fields: ApiFieldError[];
  code: string;
  status: number;

  constructor(message: string, fields: ApiFieldError[] = [], code = 'validation_error', status = 400) {
    super(message);
    this.name = 'ApiValidationError';
    this.fields = fields;
    this.code = code;
    this.status = status;
  }
}

export async function request(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch('/api/' + path, { ...init, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error(method === 'GET'
      ? 'Сервер не отвечает. Проверьте, запущен ли бэкенд в Docker.'
      : 'Нет ответа от сервера. Проверьте данные перед повторной отправкой.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const err = data?.error;
    const msg = err?.message || 'Ошибка API (HTTP ' + res.status + ')';
    if (res.status === 400 || res.status === 404) {
      throw new ApiValidationError(msg, err?.fields ?? [], err?.code ?? 'request_error', res.status);
    }
    if (res.status >= 500 && !err?.message) {
      throw new Error('Нет ответа от API (HTTP ' + res.status + '). Проверьте бэкенд в Docker.');
    }
    throw new Error(msg + ' (HTTP ' + res.status + ')');
  }
  return res;
}

export async function json<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await request(path, method, body);
  return res.json().catch(() => {
    throw new Error('Некорректный ответ API. Обновите страницу и проверьте данные.');
  });
}

export async function page<T>(path: string, query: object): Promise<Page<T>> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const res = await request(path + (params.size ? '?' + params.toString() : ''));
  return { items: await res.json(), hasMore: res.headers.get('X-Has-More') === 'true' };
}

import type { APIRequestContext, APIResponse } from '@playwright/test';

export interface PbRecord {
  id: string;
  [key: string]: unknown;
}

export interface AuthResult {
  token: string;
  record: PbRecord;
}

export interface MultipartFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

export interface ApiOptions {
  token?: string;
  data?: Record<string, unknown>;
  multipart?: Record<string, MultipartFile>;
  params?: Record<string, string>;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Small Playwright-request based PocketBase client used by the security tests. */
export class PocketBaseApi {
  private readonly baseUrl: string;

  constructor(
    private readonly client: APIRequestContext,
    baseUrl: string,
    private readonly delayMs: number,
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async send(
    method: string,
    pathOrUrl: string,
    options: ApiOptions = {},
  ): Promise<APIResponse> {
    const url = pathOrUrl.startsWith('http')
      ? pathOrUrl
      : `${this.baseUrl}${pathOrUrl}`;

    for (let attempt = 0; ; attempt += 1) {
      const response = await this.client.fetch(url, {
        method,
        headers: options.token
          ? { Authorization: options.token }
          : undefined,
        data: options.data,
        multipart: options.multipart,
        params: options.params,
      });

      if (response.status() !== 429 || attempt >= 8) {
        if (this.delayMs > 0) await sleep(this.delayMs);
        return response;
      }

      await response.dispose();
      const waitMs = Math.min(30_000, 5_000 * (attempt + 1));
      console.log(`PocketBase rate limit; retrying in ${waitMs / 1000}s.`);
      await sleep(waitMs);
    }
  }

  async json<T>(
    method: string,
    path: string,
    options: ApiOptions = {},
  ): Promise<T> {
    const response = await this.send(method, path, options);
    if (!response.ok()) {
      throw new Error(
        `${method} ${path} failed with HTTP ${response.status()}.`,
      );
    }
    return (await response.json()) as T;
  }

  async auth(
    collection: string,
    identity: string,
    password: string,
  ): Promise<AuthResult> {
    return this.json<AuthResult>(
      'POST',
      `/api/collections/${encodeURIComponent(collection)}/auth-with-password`,
      { data: { identity, password } },
    );
  }

  async collection<T>(name: string, token: string): Promise<T> {
    return this.json<T>('GET', `/api/collections/${encodeURIComponent(name)}`, {
      token,
    });
  }

  async list<T extends PbRecord>(
    collection: string,
    token: string,
    params: Record<string, string> = {},
  ): Promise<T[]> {
    const items: T[] = [];
    let page = 1;
    let totalPages = 1;
    do {
      const body = await this.json<{
        items: T[];
        totalPages?: number;
      }>('GET', `/api/collections/${encodeURIComponent(collection)}/records`, {
        token,
        params: { ...params, perPage: '200', page: String(page) },
      });
      items.push(...body.items);
      totalPages = body.totalPages ?? 1;
      page += 1;
    } while (page <= totalPages);
    return items;
  }

  async get<T extends PbRecord>(
    collection: string,
    id: string,
    token: string,
    params: Record<string, string> = {},
  ): Promise<T> {
    return this.json<T>(
      'GET',
      `/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(id)}`,
      { token, params },
    );
  }

  async create<T extends PbRecord>(
    collection: string,
    data: Record<string, unknown>,
    token: string,
  ): Promise<T> {
    return this.json<T>(
      'POST',
      `/api/collections/${encodeURIComponent(collection)}/records`,
      { token, data },
    );
  }

  async update<T extends PbRecord>(
    collection: string,
    id: string,
    data: Record<string, unknown>,
    token: string,
  ): Promise<T> {
    return this.json<T>(
      'PATCH',
      `/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(id)}`,
      { token, data },
    );
  }

  async updateWithFiles<T extends PbRecord>(
    collection: string,
    id: string,
    files: Record<string, MultipartFile>,
    token: string,
  ): Promise<T> {
    return this.json<T>(
      'PATCH',
      `/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(id)}`,
      { token, multipart: files },
    );
  }

  async delete(
    collection: string,
    id: string,
    token: string,
  ): Promise<APIResponse> {
    return this.send(
      'DELETE',
      `/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(id)}`,
      { token },
    );
  }

  async fileToken(token: string): Promise<string> {
    const body = await this.json<{ token: string }>('POST', '/api/files/token', {
      token,
    });
    return body.token;
  }

  fileUrl(
    record: PbRecord,
    filename: string,
    token?: string,
    options: { thumb?: string; download?: boolean } = {},
  ): string {
    const collection = String(
      record.collectionId ?? record.collectionName ?? '',
    );
    if (!collection) throw new Error('The file record has no collection ID.');

    const params = new URLSearchParams();
    if (token) params.set('token', token);
    if (options.thumb) params.set('thumb', options.thumb);
    if (options.download) params.set('download', '1');
    const query = params.toString();
    return (
      `${this.baseUrl}/api/files/${encodeURIComponent(collection)}/` +
      `${encodeURIComponent(record.id)}/${encodeURIComponent(filename)}` +
      `${query ? `?${query}` : ''}`
    );
  }

  async getUrl(url: string): Promise<APIResponse> {
    return this.send('GET', url);
  }
}

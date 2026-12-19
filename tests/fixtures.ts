import { test as base, request, type APIRequestContext } from '@playwright/test';
import { ApiClient } from './generated/api-client';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:3000';
const username = process.env.AUTOMATION_USERNAME || 'automation_user';
const password = process.env.AUTOMATION_PASSWORD || '';

/**
 * ApiSignIn: exchanges the automation credentials for a Bearer token.
 * Credentials come from .env locally and from GitHub secrets in CI -
 * never from committed code.
 */
export class ApiSignIn {
  static async getToken(): Promise<string> {
    if (!password) throw new Error('AUTOMATION_PASSWORD is not set (.env locally, repository secret in CI)');
    const ctx = await request.newContext({ baseURL });
    try {
      const res = await ctx.post('/api/auth/signin', { data: { username, password } });
      if (!res.ok()) throw new Error(`Sign-in failed: ${res.status()} ${await res.text()}`);
      const body = await res.json();
      return body.accessToken as string;
    } finally {
      await ctx.dispose();
    }
  }
}

type Fixtures = {
  /** Authenticated generated client: token injected into every request. */
  api: ApiClient;
  /** Same client with no token, for 401 negative tests. */
  anonApi: ApiClient;
  /** Raw authenticated request context for ad-hoc calls. */
  authedRequest: APIRequestContext;
};

export const test = base.extend<Fixtures>({
  authedRequest: async ({}, use) => {
    const token = await ApiSignIn.getToken();
    const ctx = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    await use(ctx);
    await ctx.dispose();
  },
  api: async ({ authedRequest }, use) => {
    await use(new ApiClient(authedRequest));
  },
  anonApi: async ({}, use) => {
    const ctx = await request.newContext({ baseURL });
    await use(new ApiClient(ctx));
    await ctx.dispose();
  },
});

export { expect } from '@playwright/test';

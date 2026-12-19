import { test, expect } from './fixtures';

test.describe('authentication', () => {
  test('sign-in with valid credentials returns a Bearer token', async ({ anonApi }) => {
    const res = await anonApi.signIn({
      username: process.env.AUTOMATION_USERNAME || 'automation_user',
      password: process.env.AUTOMATION_PASSWORD || '',
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.tokenType).toBe('Bearer');
    expect(body.accessToken.split('.')).toHaveLength(3); // JWT header.payload.signature
  });

  test('sign-in with a wrong password is rejected', async ({ anonApi }) => {
    const res = await anonApi.signIn({ username: 'automation_user', password: 'definitely-wrong' });
    expect(res.status()).toBe(401);
    expect((await res.json()).error.code).toBe('INVALID_CREDENTIALS');
  });

  test('product endpoints reject a garbage token', async ({ request }) => {
    const res = await request.get('/api/products', { headers: { Authorization: 'Bearer not-a-real-token' } });
    expect(res.status()).toBe(401);
  });
});

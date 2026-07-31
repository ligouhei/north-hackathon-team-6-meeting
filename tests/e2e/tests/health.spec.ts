import { test, expect } from '@playwright/test';

test.skip(process.env.RUN_E2E !== '1', 'E2E browser tests require RUN_E2E=1 and a running web server');

test('health endpoint returns ok', async ({ request }) => {
  const response = await request.get('/health');
  await expect(response).toBeOK();
  await expect(await response.json()).toEqual({ status: 'ok' });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { refusedPackages } from './assert-publishable.mjs';

/** An npm that gives a token for the packages of `trusted` only. */
function npm(trusted) {
  const calls = [];
  const request = async (url, init) => {
    calls.push({ url, ...init });
    const ok = trusted.some((name) => url.endsWith(name.replace('/', '%2f')));
    return new Response(ok ? '{"token":"t"}' : '{"message":"no"}', {
      status: ok ? 201 : 404,
    });
  };
  return { calls, request };
}

test('names the packages npm refuses, with its answer', async () => {
  const { request } = npm(['@udixio/core']);
  assert.deepEqual(
    await refusedPackages(['@udixio/core', '@udixio/motion'], 'id', request),
    ['@udixio/motion: 404 {"message":"no"}'],
  );
});

test('asks for each package with the token of the job', async () => {
  const { calls, request } = npm(['@udixio/core']);
  assert.deepEqual(await refusedPackages(['@udixio/core'], 'id', request), []);
  assert.deepEqual(calls, [
    {
      url: 'https://registry.npmjs.org/-/npm/v1/oidc/token/exchange/package/@udixio%2fcore',
      method: 'POST',
      headers: { Authorization: 'Bearer id' },
    },
  ]);
});

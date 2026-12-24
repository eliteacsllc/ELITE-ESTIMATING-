import assert from 'node:assert/strict';
import test from 'node:test';
import { runtimeEnv } from '../src/runtime-env.ts';

const input = {
  PORT: '8787',
  ELITE_ALLOW_EPHEMERAL: '0',
  ELITE_REQUIRE_IDEMPOTENCY: '1',
  ELITE_REQUIRE_RATE_LIMIT: '1',
  ELITE_RATE_LIMIT_CAPACITY: '120',
  ELITE_RATE_LIMIT_REFILL_PER_SECOND: '2',
  ELITE_REQUIRE_BLOB_STORAGE: '1',
  ELITE_OUTBOX_MAX_PENDING: '1000',
  ELITE_OUTBOX_MAX_AGE_SECONDS: '300',
  ELITE_OUTBOX_MAX_EXHAUSTED: '0',
  DATABASE_URL: 'fixture-db',
  ELITE_AUTH_SECRET: 'fixture-auth',
  ELITE_METRICS_TOKEN: 'fixture-metrics',
  R2_ACCOUNT_ID: 'fixture-account',
  R2_BUCKET: 'fixture-bucket',
  R2_ACCESS_KEY_ID: 'fixture-access',
  R2_SECRET_ACCESS_KEY: 'fixture-secret',
  ELITE_CLAIMS_WEBHOOK_URL: 'https://claims.example',
  ELITE_CLAIMS_WEBHOOK_SECRET: 'fixture-webhook',
  ELITE_ESTIMATICS_SERVICE_URL: ' https://estimatics.example ',
  ELITE_ESTIMATICS_SERVICE_TOKEN: ' fixture-estimatics ',
};

test('Worker forwards normalized Estimatics config and preserves prior runtime flags', () => {
  const result = runtimeEnv(input);
  assert.equal(result.ELITE_ESTIMATICS_SERVICE_URL, 'https://estimatics.example');
  assert.equal(result.ELITE_ESTIMATICS_SERVICE_TOKEN, 'fixture-estimatics');
  for (const [key, value] of Object.entries(input)) {
    if (!key.startsWith('ELITE_ESTIMATICS')) assert.equal(result[key], value, key);
  }
  assert.equal(runtimeEnv({...input, ELITE_OIDC_ISSUER:'https://issuer.example'}).ELITE_OIDC_ISSUER,'https://issuer.example');
});

test('Worker fails closed for missing or blank Estimatics configuration', () => {
  for (const value of [undefined, '', '  ']) {
    assert.throws(() => runtimeEnv({...input, ELITE_ESTIMATICS_SERVICE_URL:value}), /configuration_missing/);
    assert.throws(() => runtimeEnv({...input, ELITE_ESTIMATICS_SERVICE_TOKEN:value}), /configuration_missing/);
  }
});

test('Worker rejects invalid or unsafe Estimatics URL without leaking config', () => {
  for (const value of ['http://estimatics.example', 'not-a-url', 'https://x:y@estimatics.example', 'https://estimatics.example?q=example', 'https://estimatics.example#example']) {
    assert.throws(() => runtimeEnv({...input, ELITE_ESTIMATICS_SERVICE_URL:value}), /url_invalid/);
  }
});

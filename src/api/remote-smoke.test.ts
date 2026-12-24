import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';

const entrypoint = new URL('./remote-smoke.js', import.meta.url).href;
const harness = `
import assert from 'node:assert/strict';
const calls = [];
let claimId = '', idempotencyKey = '';
const estimateId = 'fixture-e1';
const mode = process.env.FIXTURE_MODE;
globalThis.fetch = async (input, init) => {
  const url = new URL(String(input));
  assert.equal(url.origin, 'https://staging.invalid');
  calls.push((init?.method || 'GET') + ' ' + url.pathname);
  if (url.pathname === '/health') return Response.json({status:'ok'});
  if (url.pathname === '/ready') return Response.json({
    status:'ready',
    rateLimitDurable:mode !== 'rate-not-durable',
    rateLimitHealthy:mode !== 'rate-unhealthy',
    capabilities:{governance:'available',idempotency:'available',
      estimaticsConfiguration:mode === 'missing-estimatics' ? 'unconfigured' : 'configured'},
  });
  if (url.pathname === '/v1/estimates') {
    const parsed=JSON.parse(String(init?.body));
    const headers=new Headers(init?.headers);
    assert.ok(headers.get('authorization')?.startsWith('Bearer '));
    const key=headers.get('idempotency-key') || '';
    if (!claimId) {
      claimId=parsed.claimId; idempotencyKey=key;
      return Response.json({id:estimateId},{status:201,headers:{'idempotency-replayed':'false'}});
    }
    assert.equal(parsed.claimId, claimId);
    assert.equal(key, idempotencyKey);
    return Response.json({id:estimateId},{status:200,headers:{'idempotency-replayed':'true'}});
  }
  if (url.pathname === '/v1/estimates/'+estimateId) return Response.json({id:estimateId,claimId});
  if (url.pathname === '/v1/estimates/'+estimateId+'/void') return Response.json({id:estimateId,status:'void'});
  throw new Error('unexpected fixture request');
};
if (mode === 'configured') {
  await import(process.env.FIXTURE_ENTRY);
  assert.deepEqual(calls,['GET /health','GET /ready','POST /v1/estimates','POST /v1/estimates',
    'GET /v1/estimates/'+estimateId,'POST /v1/estimates/'+estimateId+'/void']);
} else {
  await assert.rejects(import(process.env.FIXTURE_ENTRY), {
    message: mode === 'missing-estimatics' ? /Estimatics configuration/
      : mode === 'rate-not-durable' ? /rate limiting must be durable/ : /rate limiting must be healthy/,
  });
  assert.deepEqual(calls,['GET /health','GET /ready']);
}
`;

for (const mode of ['missing-estimatics','rate-not-durable','rate-unhealthy','configured']) {
  test('remote smoke runs against an offline fixture: ' + mode, () => {
    const result = spawnSync(process.execPath, ['--input-type=module','-e',harness], {
      env: {
        ELITE_AUTH_SECRET: 'fixture-'.repeat(6),
        ELITE_SMOKE_BASE_URL: 'https://staging.invalid',
        FIXTURE_ENTRY: entrypoint,
        FIXTURE_MODE: mode,
      },
      encoding:'utf8',
      timeout:15000,
    });
    assert.equal(result.status, 0, String(result.error || result.stderr));
  });
}

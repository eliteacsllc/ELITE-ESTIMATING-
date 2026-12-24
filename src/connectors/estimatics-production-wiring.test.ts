import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The test executes from either src/connectors or dist/connectors.
const read = (path: string) => readFile(new URL('../../' + path, import.meta.url), 'utf8');

test('Estimating public API exports Estimatics contracts and receipts', async () => {
  const source = await read('src/index.ts');
  for (const module of ['estimatics', 'estimatics-client', 'estimatics-receipts']) {
    assert.ok(source.includes('connectors/' + module + '.js'), module);
  }
});

test('Estimatics config is required by deployment, diagnostic and Worker runtime', async () => {
  const [deploy, diagnostic, worker, mapping, config] = await Promise.all([
    read('.github/workflows/deploy-cloudflare-production.yml'),
    read('.github/workflows/production-setup-diagnostic.yml'),
    read('deploy/cloudflare/src/index.ts'),
    read('deploy/cloudflare/src/runtime-env.ts'),
    read('deploy/cloudflare/wrangler.jsonc'),
  ]);
  const required = JSON.parse(config).secrets.required;
  for (const name of ['ELITE_ESTIMATICS_SERVICE_URL', 'ELITE_ESTIMATICS_SERVICE_TOKEN']) {
    assert.ok(required.includes(name), name);
    assert.ok(deploy.includes(name), name);
    assert.ok(diagnostic.includes(name), name);
    assert.ok(mapping.includes(name), name);
  }
  assert.match(worker, /const envVars = runtimeEnv\(env\)/);
  assert.match(worker, /startOptions: \{ envVars,/);
  assert.match(deploy, /must use HTTPS/);
  assert.match(diagnostic, /must use HTTPS/);
});

test('both production evidence entrypoints require benchmark and exact-head authorization', async () => {
  for (const path of ['.github/workflows/deploy-cloudflare-production.yml', '.github/workflows/production-setup-diagnostic.yml']) {
    const source = await read(path);
    for (const name of ['ELITE_LAUNCH_MANIFEST_JSON', 'ELITE_BENCHMARK_CERTIFICATION_JSON', 'ELITE_RELEASE_AUTHORIZATION_JSON', 'ELITE_RELEASE_AUTHORIZATION_PATH']) {
      assert.ok(source.includes(name), name);
    }
    assert.match(source, /npm run launch:final:authorized/);
    assert.match(source, /trap 'rm -rf "\$evidence_dir"' EXIT/);
  }
});

test('Cloudflare dry run uses the actual nested adapter and committed lockfile', async () => {
  const source = await read('.github/workflows/cloudflare-dry-run.yml');
  assert.match(source, /deploy\/cloudflare\/wrangler\.jsonc/);
  assert.match(source, /deploy\/cloudflare\/package-lock\.json/);
  assert.match(source, /working-directory: deploy\/cloudflare/);
  assert.match(source, /\.\/node_modules\/\.bin\/wrangler deploy --config wrangler\.jsonc --dry-run/);
  assert.doesNotMatch(source, /No root Wrangler config/);
});

test('public readiness contract satisfies durable-rate-limiter and config-only smoke checks', async () => {
  const [server, smoke] = await Promise.all([read('src/api/server.ts'), read('src/api/remote-smoke.ts')]);
  assert.match(server, /rateLimitDurable: state\.rateLimitDurable/);
  assert.match(server, /rateLimitHealthy: state\.rateLimitHealthy/);
  assert.match(server, /estimaticsConfiguration: state\.estimaticsConfigured/);
  assert.match(smoke, /ready\.rateLimitDurable, true/);
  assert.match(smoke, /ready\.rateLimitHealthy, true/);
  assert.match(smoke, /capabilities\.estimaticsConfiguration, 'configured'/);
  assert.doesNotMatch(smoke, /\/estimatics-context|\/v1\/knowledge\/search/);
});

# Cloudflare Containers deployment adapter

This adapter deploys the verified root `Dockerfile` behind a Cloudflare Worker without rewriting the Elite Estimating application runtime.

## Architecture

- Cloudflare Worker receives public HTTP traffic.
- `getRandom()` routes across two stateless `EliteEstimatingContainer` instances.
- Both containers share the production PostgreSQL database, including distributed rate-limit buckets and idempotency state.
- Evidence remains in Cloudflare R2 through the application's existing S3-compatible R2 client.
- Worker Secrets are injected into the container only at runtime.
- `startAndWaitForPorts()` blocks forwarding until port 8787 is accepting traffic.

## Required Worker Secrets

Set these with `wrangler secret put <NAME>` from this directory; never commit values:

`DATABASE_URL`, `ELITE_METRICS_TOKEN`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `ELITE_CLAIMS_WEBHOOK_URL`, `ELITE_CLAIMS_WEBHOOK_SECRET`, `ELITE_ESTIMATICS_SERVICE_URL`, `ELITE_ESTIMATICS_SERVICE_TOKEN`.

Authentication also requires either `ELITE_AUTH_SECRET` or the OIDC set `ELITE_OIDC_ISSUER`, `ELITE_OIDC_AUDIENCE`, and `ELITE_OIDC_JWKS_URL`. OIDC is preferred for enterprise production.

## Before deployment

1. Provision production PostgreSQL and run the root migrations through `009_rate_limit_buckets.sql` or later.
2. Provision the R2 bucket and scoped R2 API credentials.
3. Configure Claims Management HTTPS webhook delivery and secret.
4. Configure identity, metrics, the approved Estimatics HTTPS URL and scoped service token, and all required Worker Secrets. A configuration-format check is not an upstream connectivity result.
5. Complete the validated market and benchmark manifests, and an exact-head evidence-backed authorization. Run the root `npm run launch:final:authorized -- <launch-manifest.json> <benchmark-certification.json>` with `ELITE_RELEASE_AUTHORIZATION_PATH` pointing to the controlled authorization record.
6. Run `npm ci --ignore-scripts --no-audit --no-fund` and `npm run check` in this directory. The Cloudflare dry-run workflow checks this nested adapter and its committed lockfile without deploying.
7. Use the canonical evidence-gated production workflow only after the final checker and exact-head authorization are GREEN for the intended market. The raw adapter deploy command is not an authorization path.
8. After deployment, verify `/ready`, `/health`, authenticated mutation idempotency, evidence upload/download, webhook delivery, and backup/restore evidence.

A successful Cloudflare deployment is not itself launch certification. The launch evidence manifest remains authoritative for market readiness.

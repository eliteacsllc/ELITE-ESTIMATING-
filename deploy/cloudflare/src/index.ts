import { Container, getRandom } from '@cloudflare/containers';

import { runtimeEnv, type RuntimeEnv } from './runtime-env';

interface Env extends RuntimeEnv {
  ELITE_ESTIMATING: DurableObjectNamespace<EliteEstimatingContainer>;
}

export class EliteEstimatingContainer extends Container {
  defaultPort = 8787;
  requiredPorts = [8787];
  sleepAfter = '30m';
  enableInternet = true;
}

const INSTANCE_COUNT = 2;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const envVars = runtimeEnv(env);
    const container = await getRandom(env.ELITE_ESTIMATING, INSTANCE_COUNT);
    await container.startAndWaitForPorts({
      ports: [8787],
      startOptions: { envVars, enableInternet: true },
      cancellationOptions: { portReadyTimeoutMS: 30_000 },
    });
    return container.fetch(request);
  },
};

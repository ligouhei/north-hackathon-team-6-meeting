import type { DemoActor, DemoBundle, DemoRoom, DemoRule } from './seed';
import { assertDemoSeedInvariants, demoActors, demoBundles, demoRooms, demoRules } from './seed';

export interface DemoSeedSnapshot {
  actors: DemoActor[];
  rooms: DemoRoom[];
  rules: DemoRule[];
  bundles: DemoBundle[];
}

export function createDemoSeedSnapshot(): DemoSeedSnapshot {
  return {
    actors: demoActors,
    rooms: demoRooms,
    rules: demoRules,
    bundles: demoBundles,
  };
}

export function assertCanResetDemoSeed(mode: string | undefined): boolean {
  return mode === 'demo';
}

export function validateDemoSeedSnapshot(snapshot: DemoSeedSnapshot): void {
  assertDemoSeedInvariants(snapshot);
}

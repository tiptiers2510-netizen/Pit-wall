/**
 * Telemetry provider interface — the seam for future automatic integrations.
 *
 * MILESTONE 1 STATUS: no provider is implemented. Monoposto has no verified
 * integration in this project, therefore `getTelemetryProvider()` returns
 * `null` and every value in the app is labelled MANUAL.
 *
 * To add a provider later (game UDP bridge, telemetry API, …) implement this
 * interface, register it in `getTelemetryProvider`, and it will be the only
 * place that is allowed to emit `source: 'AUTOMATIC'` frames.
 */

import type { TelemetryFrame, TelemetryPatch } from '@/lib/domain/types';

export interface TelemetryProviderInfo {
  id: string;
  name: string;
  /** True only when a real, verified data source is connected. */
  verified: boolean;
}

export interface TelemetryProvider {
  readonly info: TelemetryProviderInfo;
  /** Subscribe to frames. Returns an unsubscribe function. */
  subscribe(onFrame: (frame: Omit<TelemetryFrame, 'source'>) => void): () => void;
  /** Optional: push values back to the source (setup changes, etc.). */
  apply?(patch: TelemetryPatch): Promise<void>;
}

/** No automatic source exists in Milestone 1. This is intentional. */
export function getTelemetryProvider(): TelemetryProvider | null {
  return null;
}

export function isAutomaticTelemetryAvailable(): boolean {
  return getTelemetryProvider() !== null;
}

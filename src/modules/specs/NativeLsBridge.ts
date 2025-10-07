// NativeLsBridge.ts
import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export type TickDto = {
  id: string;
  symbol: string;
  bid: number;
  ask: number;
  ts: number; // epoch ms
};

export interface Spec extends TurboModule {
  getTicksSnapshot(symbols: string[]): Promise<ReadonlyArray<TickDto>>;
  subscribeTicks(
    symbols: string[],
    cb: (upserts: ReadonlyArray<TickDto>, removedIds: ReadonlyArray<string>) => void,
  ): number;
  unsubscribe(id: number): void;
}

const LsBridge = TurboModuleRegistry.getEnforcing<Spec>('LsBridge');
export default LsBridge;

// удобные обёртки
export const fetchSnapshot = (symbols: string[]) => LsBridge.getTicksSnapshot(symbols);
export const subscribeTicks = (
  symbols: string[],
  onUpdate: Parameters<Spec['subscribeTicks']>[1],
) => {
  const id = LsBridge.subscribeTicks(symbols, onUpdate);
  return () => LsBridge.unsubscribe(id);
};

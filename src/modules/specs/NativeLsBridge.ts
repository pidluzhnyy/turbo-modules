import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type TickDto = {
  id: string;
  symbol: string;
  bid: number;
  ask: number;
  ts: number; // epoch ms
};

export interface Spec extends TurboModule {
  // Методы для поддержки NativeEventEmitter на iOS
  addListener(eventName: string): void;
  removeListeners(count: number): void;

  getTicksSnapshot(symbols: string[]): Promise<ReadonlyArray<TickDto>>;

  /**
   * Запускает симуляцию и возвращает уникальный ID подписки.
   * @param symbols Список акций для этой подписки.
   * @returns Promise, который разрешается в уникальный ID подписки (string).
   */
  subscribe(symbols: string[]): Promise<string>;

  /**
   * Останавливает симуляцию для конкретной подписки.
   * @param subscriptionId Уникальный ID, который нужно остановить.
   */
  unsubscribe(subscriptionId: string): void;
}

export default TurboModuleRegistry.getEnforcing<Spec>('LsBridge');

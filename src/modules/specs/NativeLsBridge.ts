import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type TickDto = {
  id: string;
  symbol: string;
  bid: number;
  ask: number;
  ts: number; // epoch ms
};

/**
 * Обновленный, "умный" интерфейс нашего Turbo-модуля.
 */
export interface Spec extends TurboModule {
  // Старый getTicksSnapshot пока оставляем, если он нужен где-то еще.
  getTicksSnapshot(symbols: string[]): Promise<ReadonlyArray<TickDto>>;

  /**
   * Запускает симуляцию для конкретной подписки.
   * @param subscriptionId Уникальный ID, сгенерированный на стороне JS.
   * @param symbols Список акций для этой подписки.
   */
  subscribe(subscriptionId: string, symbols: string[]): void;

  /**
   * Останавливает симуляцию для конкретной подписки.
   * @param subscriptionId Уникальный ID, который нужно остановить.
   */
  unsubscribe(subscriptionId: string): void;
}

// Регистрируем модуль с новой спецификацией.
export default TurboModuleRegistry.getEnforcing<Spec>('LsBridge');

import { useEffect, useRef, useState } from 'react';
import { NativeEventEmitter } from 'react-native';
import LsBridge, { TickDto } from '../specs/NativeLsBridge';

const TICK_EVENT_NAME = 'LsBridge.tickUpdate';
const LsBridgeEvents = new NativeEventEmitter(LsBridge as any);

type TickUpdateEvent = {
  subscriptionId: string;
  upserts: ReadonlyArray<TickDto>;
};

type TickWithHighlight = {
  data: TickDto;
  highlight: boolean;
};

// Глобальный слушатель и карта обработчиков остаются без изменений
let eventListener: any = null;
const handlers = new Map<string, (event: TickUpdateEvent) => void>();

function ensureGlobalListenerIsRunning() {
  if (eventListener) return;

  console.log('Starting global tick listener...');
  eventListener = LsBridgeEvents.addListener(TICK_EVENT_NAME, (event: TickUpdateEvent) => {
    const handler = handlers.get(event.subscriptionId);
    if (handler) {
      handler(event);
    }
  });
}

export function useTicks() {
  const [ticks, setTicks] = useState<Record<string, TickWithHighlight>>({});
  const [isSubscribed, setIsSubscribed] = useState(false);
  const subscriptionIdRef = useRef<string | null>(null);
  const highlightTimers = useRef<Record<string, NodeJS.Timeout>>({});

  useEffect(() => {
    ensureGlobalListenerIsRunning();
    return () => {
      // При размонтировании компонента, если есть активная подписка, отписываемся
      if (subscriptionIdRef.current) {
        unsubscribe();
      }
      Object.values(highlightTimers.current).forEach(clearTimeout);
    };
    // `unsubscribe` добавлена в зависимости, чтобы eslint не ругался
  }, []);

  const handleUpdate = (event: TickUpdateEvent) => {
    setTicks(currentTicks => {
      const newTicks = { ...currentTicks };
      event.upserts.forEach(tick => {
        const oldTick = currentTicks[tick.id];
        const hasChanged = oldTick && oldTick.data.bid !== tick.bid;

        if (highlightTimers.current[tick.id]) {
          clearTimeout(highlightTimers.current[tick.id]);
        }

        newTicks[tick.id] = { data: tick, highlight: hasChanged };

        if (hasChanged) {
          highlightTimers.current[tick.id] = setTimeout(() => {
            setTicks(prev => {
              if (prev[tick.id]) {
                return { ...prev, [tick.id]: { ...prev[tick.id], highlight: false } };
              }
              return prev;
            });
          }, 500);
        }
      });
      return newTicks;
    });
  };

  // 1. ФУНКЦИЯ SUBSCRIBE ТЕПЕРЬ ASYNC
  const subscribe = async (symbols: string[]) => {
    if (subscriptionIdRef.current) return;

    try {
      // 2. ВЫЗЫВАЕМ НАТИВНЫЙ МЕТОД И ДОЖИДАЕМСЯ ID
      const subId = await LsBridge.subscribe(symbols);
      console.log(`Subscribed with native ID: ${subId}`);

      // Если компонент размонтировали пока мы ждали ответ, ничего не делаем
      if (!subscriptionIdRef) return;

      subscriptionIdRef.current = subId;

      // 3. РЕГИСТРИРУЕМ ОБРАБОТЧИК ДЛЯ ПОЛУЧЕННОГО ID
      handlers.set(subId, handleUpdate);

      setIsSubscribed(true);

    } catch (e) {
      console.error("Failed to subscribe:", e);
    }
  };

  const unsubscribe = () => {
    const subId = subscriptionIdRef.current;
    if (!subId) return;

    LsBridge.unsubscribe(subId);
    handlers.delete(subId);

    subscriptionIdRef.current = null;
    setIsSubscribed(false);
    setTicks({});
  };

  const ticksArray = Object.values(ticks).sort((a, b) => parseInt(a.data.id, 10) - parseInt(b.data.id, 10));

  return {
    ticks: ticksArray,
    isSubscribed,
    subscribe,
    unsubscribe,
  };
}

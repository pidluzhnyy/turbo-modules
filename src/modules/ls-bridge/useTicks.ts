import { useEffect, useRef, useState } from 'react';
import type { TickDto } from '../specs/NativeLsBridge';
// ИСПРАВЛЕННЫЙ ИМПОРТ
import { NativeSubscription } from '../common/NativeSubscription';

type TickUpdateEvent = {
  upserts: ReadonlyArray<TickDto>;
};

type TickWithHighlight = {
  data: TickDto;
  highlight: boolean;
};

export function useTicks() {
  const [ticks, setTicks] = useState<Record<string, TickWithHighlight>>({});
  const [isSubscribed, setIsSubscribed] = useState(false);

  const subscriptionRef = useRef<NativeSubscription<TickUpdateEvent> | null>(null);
  const highlightTimers = useRef<Record<string, NodeJS.Timeout>>({});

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

  const subscribe = (symbols: string[]) => {
    if (subscriptionRef.current) return;

    // ИСПОЛЬЗУЕМ НОВЫЙ, ПРАВИЛЬНЫЙ API
    subscriptionRef.current = new NativeSubscription<TickUpdateEvent>({
      moduleName: 'LsBridge', // <--- Передаем имя модуля
      eventNamePrefix: 'LsBridge_tickUpdate_',
      onUpdate: handleUpdate,
    });

    subscriptionRef.current.subscribe(symbols);
    setIsSubscribed(true);
  };

  const unsubscribe = () => {
    subscriptionRef.current?.unsubscribe();
    subscriptionRef.current = null;
    setIsSubscribed(false);
    setTicks({});
  };

  useEffect(() => {
    return () => {
      subscriptionRef.current?.unsubscribe();
      Object.values(highlightTimers.current).forEach(clearTimeout);
    };
  }, []);

  const ticksArray = Object.values(ticks).sort((a, b) => parseInt(a.data.id, 10) - parseInt(b.data.id, 10));

  return {
    ticks: ticksArray,
    isSubscribed,
    subscribe,
    unsubscribe,
  };
}

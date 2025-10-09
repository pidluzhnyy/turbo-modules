import { useCallback, useEffect, useRef, useState } from 'react';
import LsBridge, { TickDto } from '../specs/NativeLsBridge';
import { startNativeEventStream, StreamHandle } from './nativeEventStream';

type TickUpdateEvent = {
  subscriptionId: string;
  upserts: ReadonlyArray<TickDto>;
};

const isTickEvent = (x: unknown): x is TickUpdateEvent =>
  typeof x === 'object' &&
  x !== null &&
  'subscriptionId' in x &&
  Array.isArray((x as any).upserts);

type TickWithHighlight = {
  data: TickDto;
  highlight: boolean;
};

export function useTicks() {
  console.log('[useTicks] ==> HOOK BODY EXECUTING (Render/Re-render)');

  const [ticks, setTicks] = useState<Record<string, TickWithHighlight>>({});
  const [isSubscribed, setIsSubscribed] = useState(false);

  const subscriptionIdRef = useRef<string | null>(null);
  const streamHandleRef = useRef<StreamHandle | null>(null);
  const highlightTimers = useRef<Record<string, NodeJS.Timeout>>({});

  const cleanupSubscription = useCallback(() => {
    console.log('[useTicks] --> Cleanup function called');
    streamHandleRef.current?.stop();
    streamHandleRef.current = null;
    if (subscriptionIdRef.current) {
      LsBridge.unsubscribe(subscriptionIdRef.current);
      subscriptionIdRef.current = null;
    }
    Object.values(highlightTimers.current).forEach(clearTimeout);
    highlightTimers.current = {};
  }, []);

  const onTicksUpdate = useCallback((batch: TickDto[]) => {
    setTicks(currentTicks => {
      const newTicks = { ...currentTicks };
      batch.forEach(tick => {
        const oldTick = currentTicks[tick.id];
        const hasChanged = oldTick && oldTick.data.bid !== tick.bid;

        if (highlightTimers.current[tick.id]) {
          clearTimeout(highlightTimers.current[tick.id]);
        }

        newTicks[tick.id] = { data: tick, highlight: hasChanged };

        if (hasChanged) {
          highlightTimers.current[tick.id] = setTimeout(() => {
            setTicks(prev => {
              if (prev[tick.id]?.highlight) {
                return { ...prev, [tick.id]: { ...prev[tick.id], highlight: false } };
              }
              return prev;
            });
          }, 500);
        }
      });
      return newTicks;
    });
  }, []);

  const subscribe = useCallback(async (symbols: string[]) => {
    if (isSubscribed) return;
    console.log('[useTicks] ==> Subscribe called');
    try {
      const subId = await LsBridge.subscribe(symbols);
      subscriptionIdRef.current = subId;

      streamHandleRef.current = startNativeEventStream<TickUpdateEvent, TickDto>(
        {
          module: LsBridge,
          event: 'LsBridge.tickUpdate',
          guard: isTickEvent,
          filter: (e) => e.subscriptionId === subId,
          flatMap: (e) => e.upserts,
          latestByKey: (tick) => tick.symbol,
        },
        onTicksUpdate
      );
      setIsSubscribed(true);
    } catch (e) {
      console.error("Failed to subscribe:", e);
      cleanupSubscription();
    }
  }, [isSubscribed, onTicksUpdate, cleanupSubscription]);

  const unsubscribe = useCallback(() => {
    console.log('[useTicks] ==> Unsubscribe called');
    cleanupSubscription();
    setIsSubscribed(false);
    setTicks({});
  }, [cleanupSubscription]);

  useEffect(() => {
    console.log('[useTicks] ==> useEffect RUNS (Component Mounted)');
    return () => {
      console.log('[useTicks] <== useEffect CLEANUP (Component Will Unmount)');
      cleanupSubscription();
    };
  }, [cleanupSubscription]);

  const ticksArray = Object.values(ticks).sort((a, b) => parseInt(a.data.id, 10) - parseInt(b.data.id, 10));

  return {
    ticks: ticksArray,
    isSubscribed,
    subscribe,
    unsubscribe,
  };
}

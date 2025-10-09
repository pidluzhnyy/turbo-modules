import {
  NativeEventEmitter,
  DeviceEventEmitter,
  EmitterSubscription,
  Platform,
} from 'react-native';

type RNModule =
  | { addListener?: (e: string) => void; removeListeners?: (n: number) => void }
  | null
  | undefined;

type Flush =
  | 'immediate'
  | { type: 'raf' }
  | { type: 'interval'; ms: number };

export type StreamOptions<TIn, TOut = TIn> = {
  module?: RNModule;
  event: string | string[];
  guard?: (x: unknown) => x is TIn;
  filter?: (e: TIn) => boolean;
  map?: (e: TIn) => TOut;
  flatMap?: (e: TIn) => TOut[];
  latestByKey?: (e: TOut) => string | number;
  flush?: Flush;
};

export type StreamHandle = {
  stop(): void;
  isActive(): boolean;
};

export function startNativeEventStream<TIn = unknown, TOut = TIn>(
  options: StreamOptions<TIn, TOut>,
  onData: (batch: TOut[]) => void
): StreamHandle {
  const {
    module,
    event,
    guard,
    filter,
    map,
    flatMap,
    latestByKey,
    flush = { type: 'raf' },
  } = options;

  const emitter =
    Platform.OS === 'ios' && module
      ? new NativeEventEmitter(module as any)
      : DeviceEventEmitter;

  const events = Array.isArray(event) ? event : [event];

  let active = true;
  let subs: EmitterSubscription[] = [];
  let scheduled = false;
  let rafId: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const bufferMap = latestByKey ? new Map<string | number, TOut>() : null;
  const bufferArr: TOut[] = [];

  const scheduleFlush = () => {
    if (scheduled || !active) return;
    scheduled = true;
    if (flush === 'immediate') {
      Promise.resolve().then(flushNow);
    } else if ('type' in flush && flush.type === 'interval') {
      timer = setTimeout(() => {
        timer = null;
        flushNow();
      }, flush.ms);
    } else {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        flushNow();
      });
    }
  };

  const flushNow = () => {
    if (!active) return;
    scheduled = false;
    const batch = bufferMap
      ? Array.from(bufferMap.values())
      : bufferArr.splice(0, bufferArr.length);
    if (bufferMap) bufferMap.clear();
    if (batch.length) {
      console.log(`[NativeStream] Flushing batch of ${batch.length} items.`);
      onData(batch);
    }
  };

  const handleEvent = (raw: unknown) => {
    console.log('[NativeStream] Event received:', JSON.stringify(raw));
    if (!active) {
      console.log('[NativeStream] ...but stream is inactive.');
      return;
    }

    if (guard && !guard(raw)) {
      console.log('[NativeStream] ...failed guard check.');
      return;
    }
    const input = (guard ? raw : (raw as TIn));

    if (filter && !filter(input)) {
      console.log('[NativeStream] ...failed filter check.');
      return;
    }
    console.log('[NativeStream] ...passed guard and filter.');

    const outputs: TOut[] = flatMap
      ? flatMap(input)
      : map
      ? [map(input)]
      : ([input as unknown as TOut]);

    if (outputs.length === 0) return;

    for (const out of outputs) {
      if (latestByKey && bufferMap) {
        const k = latestByKey(out);
        bufferMap.set(k, out);
      } else {
        bufferArr.push(out);
      }
    }
    scheduleFlush();
  };

  console.log(`[NativeStream] Adding listener for event(s): ${events.join(', ')}`)
  for (const name of events) {
    subs.push(emitter.addListener(name, handleEvent));
  }

  return {
    stop() {
      if (!active) return;
      active = false;
      console.log(`[NativeStream] Stopping listener for event(s): ${events.join(', ')}`)
      for (const s of subs) s.remove();
      subs = [];
      if (rafId != null) cancelAnimationFrame(rafId);
      if (timer != null) clearTimeout(timer);
      bufferArr.length = 0;
      bufferMap?.clear();
    },
    isActive() {
      return active;
    },
  };
}

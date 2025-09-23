import type { TurboModule, EmitterSubscription } from 'react-native';
import { NativeEventEmitter, TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  getValue(): string;
  startStreaming(): void;
  stopStreaming(): void;
}

const NativeStreamer = TurboModuleRegistry.getEnforcing<Spec>('NativeStreamer');

// Event names we expect from native
type NativeStreamerEvents = {
  onRandomNumber: (value: number) => void;
};

// A single event emitter bound to NativeStreamer
const emitter = new NativeEventEmitter();

export function addRandomNumberListener(
  callback: NativeStreamerEvents['onRandomNumber'],
): EmitterSubscription {
  return emitter.addListener('onRandomNumber', callback);
}

export default NativeStreamer;

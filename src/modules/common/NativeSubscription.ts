import { NativeEventEmitter, NativeModules, TurboModuleRegistry } from 'react-native';
import type { EmitterSubscription } from 'react-native';

function uuidv4() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface SubscribableModule {
  subscribe(subscriptionId: string, params: any): void;
  unsubscribe(subscriptionId: string): void;
}

interface SubscriptionOptions<T> {
  moduleName: string;
  eventNamePrefix: string;
  onUpdate: (data: T) => void;
}

/**
 * ИСПРАВЛЕННЫЙ универсальный класс для управления подпиской.
 * Инициализируется ИМЕНЕМ модуля, а не самим модулем.
 */
export class NativeSubscription<T> {
  private nativeModule: SubscribableModule;
  private eventNamePrefix: string;
  private onUpdate: (data: T) => void;

  private subscriptionId: string | null = null;
  private eventListener: EmitterSubscription | null = null;
  private eventEmitter: NativeEventEmitter;

  constructor(options: SubscriptionOptions<T>) {
    this.eventNamePrefix = options.eventNamePrefix;
    this.onUpdate = options.onUpdate;

    // 1. Получаем TurboModule proxy по имени
    this.nativeModule = TurboModuleRegistry.getEnforcing<SubscribableModule>(options.moduleName);

    // 2. Получаем "сырой" NativeModule для EventEmitter по имени (ПРАВИЛЬНЫЙ СПОСОБ)
    const rawNativeModule = NativeModules[options.moduleName];
    if (!rawNativeModule) {
      throw new Error(`Native module "${options.moduleName}" not found.`);
    }
    this.eventEmitter = new NativeEventEmitter(rawNativeModule);
  }

  subscribe(params: any) {
    if (this.subscriptionId) {
      console.warn('Already subscribed.');
      return;
    }

    this.subscriptionId = uuidv4();
    const eventName = this.eventNamePrefix + this.subscriptionId;

    console.log(`Subscribing with id: ${this.subscriptionId}, event: ${eventName}`);

    this.eventListener = this.eventEmitter.addListener(eventName, (data: T) => {
      this.onUpdate(data);
    });

    this.nativeModule.subscribe(this.subscriptionId, params);
  }

  unsubscribe() {
    if (!this.subscriptionId) {
      return;
    }

    console.log(`Unsubscribing from id: ${this.subscriptionId}`);

    this.nativeModule.unsubscribe(this.subscriptionId);

    if (this.eventListener) {
      this.eventListener.remove();
      this.eventListener = null;
    }

    this.subscriptionId = null;
  }
}

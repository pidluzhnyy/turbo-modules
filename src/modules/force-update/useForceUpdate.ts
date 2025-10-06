import { useEffect, useState } from 'react';
import { NativeEventEmitter } from 'react-native';
import ForceUpdateModule from '../specs/NativeForceUpdate';
import { ForceUpdateEvent } from './constants';

export function useForceUpdate() {
  const [isRequiredFoceUpdate, setRequired] = useState<boolean>(false);

  useEffect(() => {
    if (!ForceUpdateModule) return;

    const emitter = new NativeEventEmitter(ForceUpdateModule);

    const subscription = emitter.addListener(ForceUpdateEvent.REQUIRED, () => {
      setRequired(true);
      console.log('[native] force update is required!');
    });

    return () => subscription.remove();
  }, []);

  return isRequiredFoceUpdate;
}

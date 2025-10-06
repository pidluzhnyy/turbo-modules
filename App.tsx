import type { EmitterSubscription } from 'react-native';
import { useRef, useState } from 'react';
import { Button, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import NativeStreamer, {
  addRandomNumberListener,
} from './src/modules/specs/NativeStreamer';
import { useForceUpdate } from './src/modules/force-update/useForceUpdate';

function App() {
  const [randomValue, setRandomValue] = useState<number>();
  const sub = useRef<EmitterSubscription>(null);

  const isForceUpdateNeeded = useForceUpdate();
  // const isForceUpdateNeeded = false;

  console.log({ isForceUpdateNeeded });

  const start = () => {
    sub.current = addRandomNumberListener(value => {
      console.log('Random number from native:', value);
      setRandomValue(value);
    });
    NativeStreamer.startStreaming();
  };

  const stop = () => {
    NativeStreamer.startStreaming();
    sub.current?.remove();
  };

  const getValue = () => {
    console.log(NativeStreamer?.getValue());
  };

  if (isForceUpdateNeeded) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, gap: 8 }}>
          <Text>Update Required</Text>
          <Text>
            A new version of the app is available. Please update to continue
            using the application.
          </Text>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, gap: 8 }}>
        <View style={{ margin: 12 }}>
          <Text>Random number from native: {randomValue}</Text>
        </View>
        <Button title="get one time value" onPress={getValue} />
        <Button title="start subscription" onPress={start} />
        <Button title="end subscription" onPress={stop} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default App;

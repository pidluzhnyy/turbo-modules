import type { EmitterSubscription } from 'react-native';
import { useRef, useState } from 'react';
import { Button, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import NativeStreamer, {
  addRandomNumberListener,
} from './src/modules/specs/NativeStreamer';

function App() {
  const [randomValue, setRandomValue] = useState<number>();
  const sub = useRef<EmitterSubscription>(null);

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

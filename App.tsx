import type { EmitterSubscription } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Button,
  Text,
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

// --- Импорты ---
import NativeStreamer, {
  addRandomNumberListener,
} from './src/modules/specs/NativeStreamer';
import { useForceUpdate } from './src/modules/force-update/useForceUpdate';
import {
  subscribeTicks,
  fetchSnapshot,
  TickDto,
} from './src/modules/specs/NativeLsBridge';

// --- Типы для нового модуля ---
type TickWithHighlight = {
  data: TickDto;
  highlight: boolean;
};

// --- Компонент для старого модуля (NativeStreamer) ---
function StreamerDemo() {
  const [randomValue, setRandomValue] = useState<number>();
  const sub = useRef<EmitterSubscription | null>(null);

  const start = () => {
    sub.current = addRandomNumberListener(value => {
      console.log('Random number from native:', value);
      setRandomValue(value);
    });
    NativeStreamer.startStreaming();
  };

  const stop = () => {
    NativeStreamer.stopStreaming();
    sub.current?.remove();
    sub.current = null;
  };

  const getValue = () => {
    console.log(NativeStreamer?.getValue());
  };

  useEffect(() => {
    // Очистка подписки при размонтировании компонента
    return () => {
      sub.current?.remove();
    };
  }, []);

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Старый модуль (NativeStreamer)</Text>
      <Text>Random number from native: {randomValue === undefined ? '...' : randomValue}</Text>
      <View style={styles.buttonContainer}>
        <Button title="get one time value" onPress={getValue} />
        <Button title="start subscription" onPress={start} />
        <Button title="end subscription" onPress={stop} />
      </View>
    </View>
  );
}

// --- Компонент для нового модуля (LsBridge) ---
function TicksMonitor() {
  const [ticks, setTicks] = useState<Record<string, TickWithHighlight>>({});
  const highlightTimers = useRef<Record<string, NodeJS.Timeout>>({});

  useEffect(() => {
    console.log('Subscribing to ticks...');
    const unsubscribe = subscribeTicks(['AAPL', 'GOOG'], (upserts, removedIds) => {
      setTicks(currentTicks => {
        const newTicks = { ...currentTicks };

        upserts.forEach(tick => {
          const oldTick = currentTicks[tick.id];
          const hasChanged = oldTick && oldTick.data.bid !== tick.bid;

          // Если для этого тика уже есть таймер, очищаем его
          if (highlightTimers.current[tick.id]) {
            clearTimeout(highlightTimers.current[tick.id]);
          }

          newTicks[tick.id] = {
            data: tick,
            highlight: hasChanged,
          };

          // Если было изменение, ставим таймер для снятия подсветки
          if (hasChanged) {
            highlightTimers.current[tick.id] = setTimeout(() => {
              setTicks(prev => {
                if (prev[tick.id]) {
                  return {
                    ...prev,
                    [tick.id]: { ...prev[tick.id], highlight: false },
                  };
                }
                return prev;
              });
            }, 500); // Длительность подсветки
          }
        });

        removedIds.forEach(id => {
          delete newTicks[id];
          if (highlightTimers.current[id]) {
            clearTimeout(highlightTimers.current[id]);
            delete highlightTimers.current[id];
          }
        });

        return newTicks;
      });
    });

    // Очистка при размонтировании
    return () => {
      console.log('Unsubscribing...');
      unsubscribe();
      Object.values(highlightTimers.current).forEach(clearTimeout);
    };
  }, []);

  const handleFetchSnapshot = async () => {
    console.log('Fetching snapshot...');
    const snapshot = await fetchSnapshot(['AAPL']);
    console.log('Received snapshot:', snapshot);
    setTicks(currentTicks => {
      const newTicks = { ...currentTicks };
      snapshot.forEach(tick => {
        newTicks[tick.id] = { data: tick, highlight: false };
      });
      return newTicks;
    });
  };

  const ticksArray = Object.values(ticks);

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Ticks Monitor (Новый модуль)</Text>
      <Button title="Fetch Snapshot for AAPL" onPress={handleFetchSnapshot} />
      <FlatList
        data={ticksArray}
        keyExtractor={item => item.data.id}
        renderItem={({ item }) => (
          <View style={[styles.tickItem, item.highlight && styles.highlighted]}>
            <Text style={{ fontWeight: 'bold' }}>{item.data.symbol}</Text>
            <Text>ID: {item.data.id}</Text>
            <Text>Bid: {item.data.bid} / Ask: {item.data.ask}</Text>
            <Text>Timestamp: {new Date(item.data.ts).toLocaleTimeString()}</Text>
          </View>
        )}
        ListEmptyComponent={<Text>Waiting for data...</Text>}
      />
    </View>
  );
}

// --- Основной компонент App с вкладками ---
function App() {
  const [activeTab, setActiveTab] = useState<'old' | 'new'>('old');
  const isForceUpdateNeeded = useForceUpdate();

  if (isForceUpdateNeeded) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.centerContainer}>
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
      <SafeAreaView style={{ flex: 1 }}>
        {/* Переключатель вкладок */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'old' && styles.activeTab]}
            onPress={() => setActiveTab('old')}>
            <Text style={[styles.tabText, activeTab === 'old' && styles.activeTabText]}>
              Старый модуль
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'new' && styles.activeTab]}
            onPress={() => setActiveTab('new')}>
            <Text style={[styles.tabText, activeTab === 'new' && styles.activeTabText]}>
              Новый модуль
            </Text>
          </TouchableOpacity>
        </View>

        {/* Контент вкладок */}
        {activeTab === 'old' ? <StreamerDemo /> : <TicksMonitor />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    flex: 1,
    padding: 16,
    gap: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  buttonContainer: {
    gap: 8,
  },
  tickItem: {
    paddingVertical: 8,
    borderRadius: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  highlighted: {
    backgroundColor: '#d0f0ff', // Светло-голубой цвет для подсветки
  },
  centerContainer: {
    flex: 1,
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#f0f0f0',
  },
  tab: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#007AFF',
  },
  tabText: {
    color: '#555',
  },
  activeTabText: {
    color: '#007AFF',
    fontWeight: 'bold',
  },
});

export default App;

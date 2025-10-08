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
import { useTicks } from './src/modules/ls-bridge/useTicks';


// --- Компонент для старого модуля (NativeStreamer) ---
// (Остается без изменений)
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
    return () => sub.current?.remove();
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

// --- Компонент для нового модуля, использующий нашу новую архитектуру ---
function TicksMonitor() {
  // 1. Вызываем хук без параметров
  const { ticks, isSubscribed, subscribe, unsubscribe } = useTicks();

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Ticks Monitor (Изолированные подписки)</Text>
      <View style={styles.buttonContainerHorizontal}>
        {/* 2. Передаем параметры подписки при нажатии */}
        <Button title="Подписаться на все" onPress={() => subscribe(['all'])} disabled={isSubscribed} />
        <Button title="Отписаться" onPress={unsubscribe} disabled={!isSubscribed} color="#FF6347" />
      </View>
      <FlatList
        data={ticks}
        keyExtractor={item => item.data.id}
        renderItem={({ item }) => (
          <View style={[styles.tickItem, item.highlight && styles.highlighted]}>
            <Text style={styles.symbolText}>{item.data.symbol}</Text>
            <View style={styles.priceContainer}>
                <Text>Bid: {item.data.bid.toFixed(2)}</Text>
                <Text>Ask: {item.data.ask.toFixed(2)}</Text>
            </View>
            <Text style={styles.timestampText}>{new Date(item.data.ts).toLocaleTimeString()}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>Нажмите "Подписаться" для получения данных</Text>}
      />
    </View>
  );
}

// --- Основной компонент App с вкладками ---
// (Остается без изменений)
function App() {
  const [activeTab, setActiveTab] = useState<'old' | 'new'>('new');
  const isForceUpdateNeeded = useForceUpdate();

  if (isForceUpdateNeeded) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.centerContainer}>
          <Text>Update Required</Text>
          <Text>A new version of the app is available. Please update to continue using the application.</Text>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'old' && styles.activeTab]}
            onPress={() => setActiveTab('old')}>
            <Text style={[styles.tabText, activeTab === 'old' && styles.activeTabText]}>Старый модуль</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'new' && styles.activeTab]}
            onPress={() => setActiveTab('new')}>
            <Text style={[styles.tabText, activeTab === 'new' && styles.activeTabText]}>Новый модуль</Text>
          </TouchableOpacity>
        </View>
        {activeTab === 'old' ? <StreamerDemo /> : <TicksMonitor />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  sectionContainer: { flex: 1, padding: 16, gap: 16 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold' },
  buttonContainer: { gap: 8 },
  // ИСПРАВЛЕННАЯ СТРОКА
  buttonContainerHorizontal: { flexDirection: 'row', justifyContent: 'space-around', gap: 16 },
  tickItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: 4, borderBottomWidth: 1, borderBottomColor: '#eee' },
  symbolText: { fontWeight: 'bold', width: '25%' },
  priceContainer: { width: '50%', alignItems: 'center' },
  timestampText: { fontSize: 12, color: '#888', width: '25%', textAlign: 'right' },
  highlighted: { backgroundColor: '#d0f0ff' },
  centerContainer: { flex: 1, gap: 8, justifyContent: 'center', alignItems: 'center' },
  tabContainer: { flexDirection: 'row', backgroundColor: '#f0f0f0' },
  tab: { flex: 1, padding: 16, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: '#007AFF' },
  tabText: { color: '#555' },
  activeTabText: { color: '#007AFF', fontWeight: 'bold' },
  emptyText: { textAlign: 'center', marginTop: 20, color: '#888' },
});

export default App;

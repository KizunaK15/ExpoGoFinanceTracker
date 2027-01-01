import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initDatabase } from './src/db/database';
import { getSetting } from './src/db/queries';
import { AuthState, getAuthState } from './src/services/authService';
import ErrorBoundary from './src/components/ErrorBoundary';
import SplashAnimation from './src/components/SplashAnimation';
import AuthScreen from './src/screens/AuthScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import AddTxScreen from './src/screens/AddTxScreen';
import HistoryScreen from './src/screens/HistoryScreen';

const Tab = createBottomTabNavigator();

function AppContent() {
  const [ready, setReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AuthState | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const backgroundedAtRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([initDatabase(), getAuthState()])
      .then(([, state]) => {
        if (!mounted) return;
        setAuthState(state);
        setReady(true);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message ?? 'Gagal memuat database lokal.');
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      async (nextState: AppStateStatus) => {
        try {
          if (nextState === 'background' || nextState === 'inactive') {
            backgroundedAtRef.current = Date.now();
          } else if (nextState === 'active' && backgroundedAtRef.current) {
            const elapsedMs = Date.now() - backgroundedAtRef.current;
            backgroundedAtRef.current = null;
            const lockSecStr = await getSetting('auto_lock_seconds', '60');
            const lockMs = (Number.parseInt(lockSecStr, 10) || 0) * 1000;
            if (elapsedMs >= lockMs) {
              const refreshed = await getAuthState();
              setAuthState(refreshed);
              setUnlocked(false);
            }
          }
        } catch {
          // Hindari crash jika pembacaan state saat transisi AppState gagal
        }
      }
    );
    return () => subscription.remove();
  }, []);

  const handleManualLock = useCallback(async () => {
    try {
      const refreshed = await getAuthState();
      setAuthState(refreshed);
      setUnlocked(false);
    } catch {
      setUnlocked(false);
    }
  }, []);

  const handleSplashFinish = useCallback(() => {
    setSplashDone(true);
  }, []);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        {!ready || !authState ? (
          <View style={styles.center}>
            <StatusBar style="light" />
            <ActivityIndicator size="large" color="#38BDF8" />
          </View>
        ) : !unlocked ? (
          <>
            <StatusBar style="light" />
            <AuthScreen
              authState={authState}
              onSuccess={async () => {
                const refreshed = await getAuthState();
                setAuthState(refreshed);
                setUnlocked(true);
              }}
            />
          </>
        ) : (
          <NavigationContainer>
            <StatusBar style="dark" />
            <Tab.Navigator
              screenOptions={({ route }) => ({
                headerTitleAlign: 'left',
                tabBarActiveTintColor: '#0284C7',
                tabBarInactiveTintColor: '#6B7280',
                headerRight: () => (
                  <TouchableOpacity
                    onPress={handleManualLock}
                    style={styles.lockBtn}
                    accessibilityLabel="Kunci Aplikasi"
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color="#0F172A"
                    />
                  </TouchableOpacity>
                ),
                tabBarIcon: ({ color, size }) => {
                  let iconName: keyof typeof Ionicons.glyphMap = 'wallet-outline';
                  if (route.name === 'Dashboard') iconName = 'wallet-outline';
                  else if (route.name === 'Tambah')
                    iconName = 'add-circle-outline';
                  else if (route.name === 'Riwayat') iconName = 'list-outline';
                  return <Ionicons name={iconName} size={size} color={color} />;
                },
              })}
            >
              <Tab.Screen
                name="Dashboard"
                component={DashboardScreen}
                options={{ title: 'DailyInThisEconomy' }}
              />
              <Tab.Screen
                name="Tambah"
                component={AddTxScreen}
                options={{ title: 'Tambah Transaksi' }}
              />
              <Tab.Screen
                name="Riwayat"
                component={HistoryScreen}
                options={{ title: 'Riwayat & Sync' }}
              />
            </Tab.Navigator>
          </NavigationContainer>
        )}

        {!splashDone && <SplashAnimation onFinish={handleSplashFinish} />}
      </View>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1120' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0B1120',
    padding: 20,
  },
  errorText: { color: '#FCA5A5', fontSize: 14, textAlign: 'center' },
  lockBtn: { marginRight: 16, padding: 4 },
});

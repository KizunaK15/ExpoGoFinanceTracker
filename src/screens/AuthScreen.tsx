import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  AuthState,
  authenticateWithBiometric,
  registerLocalAccount,
  verifyPassword,
  verifyPin,
} from '../services/authService';
import { setupInitialAccounts } from '../db/queries';
import { ACCOUNT_PRESETS, AccountPreset } from '../types/finance';

interface Props {
  authState: AuthState;
  onSuccess: () => void;
}

const DEFAULT_SELECTED = new Set(['Dompet Tunai', 'BCA', 'DANA', 'Piutang']);

export default function AuthScreen({ authState, onSuccess }: Props) {
  const [username, setUsername] = useState(authState.username || '');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [selectedPresets, setSelectedPresets] = useState<string[]>(
    ACCOUNT_PRESETS.filter((p) => DEFAULT_SELECTED.has(p.name)).map((p) => p.name)
  );
  const [mode, setMode] = useState<'pin' | 'password'>('pin');
  const [submitting, setSubmitting] = useState(false);
  const [lockedUntilMs, setLockedUntilMs] = useState(authState.lockedUntilMs);
  const [remainSec, setRemainSec] = useState(0);

  useEffect(() => {
    setLockedUntilMs(authState.lockedUntilMs);
  }, [authState.lockedUntilMs]);

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, Math.ceil((lockedUntilMs - Date.now()) / 1000));
      setRemainSec(diff);
    };
    tick();
    if (lockedUntilMs <= Date.now()) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [lockedUntilMs]);

  useEffect(() => {
    if (
      authState.isRegistered &&
      authState.biometricAvailable &&
      authState.lockedUntilMs <= Date.now()
    ) {
      authenticateWithBiometric().then((ok) => {
        if (ok) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
            () => {}
          );
          onSuccess();
        }
      });
    }
  }, [
    authState.isRegistered,
    authState.biometricAvailable,
    authState.lockedUntilMs,
    onSuccess,
  ]);

  const togglePreset = (name: string) => {
    setSelectedPresets((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleRegister = async () => {
    if (selectedPresets.length === 0) {
      Alert.alert(
        'Pilih minimal 1 akun',
        'Pilih minimal satu bank, e-wallet, atau tunai untuk mulai mencatat.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await registerLocalAccount({ username, password, pin });
      const chosen: AccountPreset[] = ACCOUNT_PRESETS.filter((p) =>
        selectedPresets.includes(p.name)
      );
      await setupInitialAccounts(chosen);
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      onSuccess();
    } catch (err: any) {
      Alert.alert('Gagal Mendaftar', err?.message ?? 'Periksa isian kamu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async () => {
    if (remainSec > 0) return;
    setSubmitting(true);
    try {
      const res =
        mode === 'pin' ? await verifyPin(pin) : await verifyPassword(password);
      if (!res.ok) {
        if (res.lockedUntilMs > Date.now()) {
          setLockedUntilMs(res.lockedUntilMs);
        }
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error
        ).catch(() => {});
        Alert.alert('Akses Ditolak', res.message ?? 'Kredensial salah.');
        return;
      }
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometric = async () => {
    if (remainSec > 0) return;
    const ok = await authenticateWithBiometric();
    if (ok) {
      onSuccess();
    }
  };

  if (!authState.isRegistered) {
    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.brandBox}>
            <View style={styles.logoBadge}>
              <Ionicons name="shield-checkmark" size={32} color="#38BDF8" />
            </View>
            <Text style={styles.title}>DailyInThisEconomy</Text>
            <Text style={styles.subtitle}>
              Keuangan pribadi offline & terenkripsi di perangkatmu.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Nama Panggilan / Username</Text>
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Mis. Prima / Budi"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.label}>Password Lokal (min. 6 karakter)</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Untuk pemulihan & keamanan utama"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.label}>PIN Cepat Harian (6 digit angka)</Text>
            <TextInput
              style={styles.input}
              value={pin}
              onChangeText={(t) => setPin(t.replace(/[^0-9]/g, '').slice(0, 6))}
              keyboardType="numeric"
              secureTextEntry
              placeholder="••••••"
              placeholderTextColor="#64748B"
              maxLength={6}
            />

            <Text style={styles.label}>
              Pilih Bank / E-Wallet yang Kamu Pakai (bisa diubah kapan saja)
            </Text>
            <View style={styles.presetGrid}>
              {ACCOUNT_PRESETS.map((preset) => {
                const active = selectedPresets.includes(preset.name);
                return (
                  <TouchableOpacity
                    key={preset.name}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => togglePreset(preset.name)}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        active && styles.presetTextActive,
                      ]}
                    >
                      {preset.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleRegister}
              disabled={submitting}
            >
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Mengenkripsi...' : 'Mulai Pakai Aplikasi'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.brandBox}>
          <View style={styles.logoBadge}>
            <Ionicons name="lock-closed" size={32} color="#38BDF8" />
          </View>
          <Text style={styles.title}>DailyInThisEconomy</Text>
          <Text style={styles.subtitle}>
            {authState.username ? `Halo, ${authState.username}` : 'Terkunci'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'pin' && styles.modeBtnActive]}
              onPress={() => setMode('pin')}
            >
              <Text
                style={[styles.modeText, mode === 'pin' && styles.modeTextActive]}
              >
                PIN 6 Digit
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modeBtn,
                mode === 'password' && styles.modeBtnActive,
              ]}
              onPress={() => setMode('password')}
            >
              <Text
                style={[
                  styles.modeText,
                  mode === 'password' && styles.modeTextActive,
                ]}
              >
                Password
              </Text>
            </TouchableOpacity>
          </View>

          {remainSec > 0 && (
            <View style={styles.lockBanner}>
              <Ionicons name="warning-outline" size={16} color="#FCA5A5" />
              <Text style={styles.lockBannerText}>
                Terlalu banyak percobaan. Tunggu {remainSec} detik.
              </Text>
            </View>
          )}

          {mode === 'pin' ? (
            <TextInput
              style={styles.pinInput}
              value={pin}
              onChangeText={(t) => setPin(t.replace(/[^0-9]/g, '').slice(0, 6))}
              keyboardType="numeric"
              secureTextEntry
              autoCorrect={false}
              placeholder="••••••"
              placeholderTextColor="#64748B"
              maxLength={6}
              textAlign="center"
            />
          ) : (
            <TextInput
              style={[styles.input, { marginTop: 12 }]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Masukkan password lokal"
              placeholderTextColor="#64748B"
            />
          )}

          <TouchableOpacity
            style={[styles.primaryBtn, remainSec > 0 && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={submitting || remainSec > 0}
          >
            <Text style={styles.primaryBtnText}>
              {remainSec > 0
                ? `Terkunci (${remainSec}d)`
                : submitting
                ? 'Memverifikasi...'
                : 'Buka Aplikasi'}
            </Text>
          </TouchableOpacity>

          {authState.biometricAvailable && (
            <TouchableOpacity
              style={styles.bioBtn}
              onPress={handleBiometric}
              disabled={remainSec > 0}
            >
              <Ionicons name="finger-print" size={20} color="#38BDF8" />
              <Text style={styles.bioBtnText}>Buka dengan Biometrik</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#0B1120' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  brandBox: { alignItems: 'center', marginBottom: 20 },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: '#111C33',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#F8FAFC', marginTop: 12 },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#111C33',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: '#F8FAFC',
  },
  pinInput: {
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingVertical: 14,
    fontSize: 24,
    letterSpacing: 10,
    fontWeight: '700',
    color: '#38BDF8',
    marginTop: 12,
  },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  presetChip: {
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  presetChipActive: { backgroundColor: '#0284C7', borderColor: '#38BDF8' },
  presetText: { fontSize: 12, color: '#94A3B8', fontWeight: '500' },
  presetTextActive: { color: '#FFFFFF', fontWeight: '700' },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  modeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: '#0B1120',
    alignItems: 'center',
  },
  modeBtnActive: { backgroundColor: '#0284C7', borderColor: '#38BDF8' },
  modeText: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  modeTextActive: { color: '#FFFFFF' },
  lockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#450A0A',
    borderWidth: 1,
    borderColor: '#991B1B',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  lockBannerText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  btnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  bioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    marginTop: 10,
  },
  bioBtnText: { color: '#38BDF8', fontSize: 14, fontWeight: '600' },
});

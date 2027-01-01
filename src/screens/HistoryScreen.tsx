import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  deleteTransaction,
  getAccounts,
  getAllTransactions,
  getSetting,
  mergeTransactionsFromImport,
  replaceTransactionsFromImport,
  setSetting,
  updateTransaction,
} from '../db/queries';
import { exportFullBackupJsonAndShare } from '../services/backupService';
import { exportTransactionsCsvAndShare } from '../services/csvExport';
import { getOcrApiKey, saveOcrApiKey } from '../services/ocrService';
import { updatePinWithPassword } from '../services/authService';
import {
  clearGitHubConfig,
  getGitHubConfig,
  pullCsvFromGitHub,
  saveGitHubConfig,
  syncCsvToGitHub,
} from '../services/syncService';
import {
  AUTO_LOCK_OPTIONS,
  Account,
  PAYMENT_METHODS,
  PaymentMethod,
  PRESET_CATEGORIES,
  THEME_MODE_OPTIONS,
  Transaction,
  TX_TYPES,
  TxType,
} from '../types/finance';
import { ThemeColors, useTheme } from '../theme/ThemeContext';

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export default function HistoryScreen() {
  const { colors, themeMode, setThemeMode } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filterType, setFilterType] = useState<TxType | 'ALL'>('ALL');
  const [filterAccount, setFilterAccount] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState<'export' | 'push' | 'pull' | 'backup' | null>(null);

  // Settings modal (Tampilan, Keamanan, Backup & Opsi Developer)
  const [devMode, setDevMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [filePath, setFilePath] = useState('data/keuangan.csv');
  const [token, setToken] = useState('');
  const [ocrApiKey, setOcrApiKey] = useState('');
  const [autoLockSec, setAutoLockSec] = useState(60);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Edit transaction modal
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<TxType>('KELUAR');
  const [editAmountRaw, setEditAmountRaw] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('TUNAI');
  const [editSource, setEditSource] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = useCallback(async () => {
    const [accList, txList, devStr] = await Promise.all([
      getAccounts(),
      getAllTransactions(),
      getSetting('developer_mode', '0'),
    ]);
    setAccounts(accList);
    setTransactions(txList);
    setDevMode(devStr === '1');
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const accountNameById = (id: string | null): string => {
    if (!id) return '';
    return accounts.find((a) => a.id === id)?.name ?? id;
  };

  const openSettings = async () => {
    const [cfg, lockStr, savedOcrKey, devStr] = await Promise.all([
      getGitHubConfig(),
      getSetting('auto_lock_seconds', '60'),
      getOcrApiKey(),
      getSetting('developer_mode', '0'),
    ]);
    setOwner(cfg.owner);
    setRepo(cfg.repo);
    setFilePath(cfg.path);
    setToken(cfg.token);
    setOcrApiKey(savedOcrKey);
    setDevMode(devStr === '1');
    const parsedLock = Number.parseFloat(lockStr);
    setAutoLockSec(Number.isFinite(parsedLock) ? parsedLock : 60);
    setCurrentPassword('');
    setNewPin('');
    setSettingsOpen(true);
  };

  const handleToggleDevMode = async (enabled: boolean) => {
    setDevMode(enabled);
    await setSetting('developer_mode', enabled ? '1' : '0');
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await setSetting('auto_lock_seconds', String(autoLockSec));
      await setSetting('developer_mode', devMode ? '1' : '0');
      if (devMode) {
        await saveOcrApiKey(ocrApiKey);
        if (owner.trim() || repo.trim() || token.trim()) {
          await saveGitHubConfig({ owner, repo, path: filePath, token });
        }
      }
      if (newPin.trim()) {
        await updatePinWithPassword(currentPassword, newPin);
      }
      setSettingsOpen(false);
      Alert.alert('Tersimpan', 'Pengaturan keamanan & sync berhasil diperbarui.');
    } catch (err: any) {
      Alert.alert('Gagal menyimpan', err?.message ?? 'Periksa isian kamu.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleClearSettings = () => {
    Alert.alert(
      'Hapus Token GitHub',
      'Kredensial GitHub tersimpan di SecureStore akan dihapus. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await clearGitHubConfig();
            setOwner('');
            setRepo('');
            setToken('');
            setFilePath('data/keuangan.csv');
          },
        },
      ]
    );
  };

  const handleExportCsv = async () => {
    setBusy('export');
    try {
      const result = await exportTransactionsCsvAndShare();
      Alert.alert(
        'Export Berhasil',
        `${result.count} transaksi disimpan ke ${result.fileName}.`
      );
    } catch (err: any) {
      Alert.alert('Export Gagal', err?.message ?? 'Terjadi kesalahan.');
    } finally {
      setBusy(null);
    }
  };

  const handlePush = async () => {
    setBusy('push');
    try {
      const result = await syncCsvToGitHub();
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      Alert.alert(
        'Push Berhasil',
        `${result.count} transaksi di-commit ke ${result.path}\n(${result.commitMessage}).`
      );
    } catch (err: any) {
      Alert.alert('Push Gagal', err?.message ?? 'Periksa koneksi atau token.');
    } finally {
      setBusy(null);
    }
  };

  const handlePull = async () => {
    setBusy('pull');
    try {
      const { transactions: remoteTxs, path } = await pullCsvFromGitHub();
      if (remoteTxs.length === 0) {
        Alert.alert('CSV Kosong', `Tidak ada baris transaksi valid di ${path}.`);
        return;
      }

      Alert.alert(
        `Ditemukan ${remoteTxs.length} Transaksi`,
        'Pilih mode restore dari GitHub ke SQLite lokal:',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Merge (Aman)',
            onPress: async () => {
              const res = await mergeTransactionsFromImport(remoteTxs);
              await loadData();
              Alert.alert(
                'Merge Selesai',
                `${res.inserted} transaksi baru ditambahkan, ${res.skipped} sudah ada.`
              );
            },
          },
          {
            text: 'Replace Penuh',
            style: 'destructive',
            onPress: async () => {
              const res = await replaceTransactionsFromImport(remoteTxs);
              await loadData();
              Alert.alert(
                'Restore Penuh Selesai',
                `${res.replaced} transaksi lokal digantikan oleh data GitHub.`
              );
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Pull Gagal', err?.message ?? 'Periksa koneksi atau token.');
    } finally {
      setBusy(null);
    }
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setEditType(tx.tx_type);
    setEditAmountRaw(String(tx.amount));
    setEditCategory(tx.category);
    setEditMethod(tx.method);
    setEditSource(tx.source_account_id);
    setEditTarget(tx.target_account_id ?? accounts[0]?.id ?? '');
    setEditDate(tx.date);
    setEditTime(tx.time);
    setEditNote(tx.note ?? '');
  };

  const handleSaveEdit = async () => {
    if (!editingTx) return;
    const amount = Number.parseInt(editAmountRaw.replace(/[^0-9]/g, ''), 10);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Nominal tidak valid', 'Masukkan nominal lebih dari 0.');
      return;
    }
    const needsTarget =
      editType === 'TRANSFER' ||
      editType === 'PIUTANG' ||
      editType === 'PELUNASAN';
    if (needsTarget && (!editTarget || editSource === editTarget)) {
      Alert.alert('Akun sama', 'Akun sumber dan tujuan harus berbeda.');
      return;
    }

    setSavingEdit(true);
    try {
      await updateTransaction(editingTx.id, {
        date: editDate.trim() || editingTx.date,
        time: editTime.trim() || editingTx.time,
        tx_type: editType,
        category: editCategory,
        amount,
        method: editMethod,
        source_account_id: editSource,
        target_account_id: needsTarget ? editTarget : null,
        note: editNote,
      });
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      setEditingTx(null);
      await loadData();
    } catch (err: any) {
      Alert.alert('Gagal update', err?.message ?? 'Terjadi kesalahan.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = (tx: Transaction) => {
    Alert.alert(
      'Hapus Transaksi',
      `Hapus ${tx.category} (${formatRupiah(tx.amount)})?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteTransaction(tx.id);
            await loadData();
          },
        },
      ]
    );
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = transactions.filter((t) => {
    if (filterType !== 'ALL' && t.tx_type !== filterType) return false;
    if (
      filterAccount !== 'ALL' &&
      t.source_account_id !== filterAccount &&
      t.target_account_id !== filterAccount
    ) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${t.category} ${t.note ?? ''} ${accountNameById(
        t.source_account_id
      )}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  return (
    <View style={styles.container}>
      <View style={styles.actionBar}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.exportBtn]}
          onPress={handleExportCsv}
          disabled={busy !== null}
        >
          {busy === 'export' ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="download-outline" size={14} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>CSV</Text>
            </>
          )}
        </TouchableOpacity>

        {devMode ? (
          <>
            <TouchableOpacity
              style={[styles.actionBtn, styles.syncBtn]}
              onPress={handlePush}
              disabled={busy !== null}
            >
              {busy === 'push' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={14} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Push</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.pullBtn]}
              onPress={handlePull}
              disabled={busy !== null}
            >
              {busy === 'pull' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="cloud-download-outline" size={14} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Pull</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={[styles.actionBtn, styles.pullBtn]}
            onPress={async () => {
              setBusy('backup');
              try {
                const res = await exportFullBackupJsonAndShare();
                Alert.alert(
                  'Backup Siap',
                  `${res.accountCount} akun & ${res.txCount} transaksi tersimpan ke ${res.fileName}.`
                );
              } catch (err: any) {
                Alert.alert(
                  'Backup Gagal',
                  err?.message ?? 'Tidak dapat membuat backup JSON.'
                );
              } finally {
                setBusy(null);
              }
            }}
            disabled={busy !== null}
          >
            {busy === 'backup' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="shield-checkmark-outline" size={14} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Backup JSON</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={openSettings}
          accessibilityLabel="Pengaturan Tampilan, Keamanan dan Opsi Developer"
        >
          <Ionicons name="settings-outline" size={18} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari kategori, catatan, atau nama akun..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterStrip}
        contentContainerStyle={styles.filterStripContent}
      >
        {(['ALL', ...TX_TYPES] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.filterChip, filterType === t && styles.filterChipActive]}
            onPress={() => setFilterType(t)}
          >
            <Text
              style={[
                styles.filterText,
                filterType === t && styles.filterTextActive,
              ]}
            >
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.accountFilterStrip}
        contentContainerStyle={styles.filterStripContent}
      >
        <TouchableOpacity
          style={[
            styles.accChip,
            filterAccount === 'ALL' && styles.accChipActive,
          ]}
          onPress={() => setFilterAccount('ALL')}
        >
          <Text
            style={[
              styles.accChipText,
              filterAccount === 'ALL' && styles.accChipTextActive,
            ]}
          >
            Semua Akun
          </Text>
        </TouchableOpacity>
        {accounts.map((acc) => (
          <TouchableOpacity
            key={acc.id}
            style={[
              styles.accChip,
              filterAccount === acc.id && styles.accChipActive,
            ]}
            onPress={() => setFilterAccount(acc.id)}
          >
            <Text
              style={[
                styles.accChipText,
                filterAccount === acc.id && styles.accChipTextActive,
              ]}
            >
              {acc.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Tidak ada transaksi yang cocok.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => openEditModal(item)}
            activeOpacity={0.75}
          >
            <View style={styles.cardLeft}>
              <Text style={styles.category}>{item.category}</Text>
              <Text style={styles.meta}>
                {item.date} {item.time} • {item.tx_type} • {item.method}
              </Text>
              <Text style={styles.meta}>
                {accountNameById(item.source_account_id)}
                {item.target_account_id
                  ? ` → ${accountNameById(item.target_account_id)}`
                  : ''}
                {item.note ? ` • ${item.note}` : ''}
              </Text>
            </View>
            <View style={styles.cardRight}>
              <Text
                style={[
                  styles.amount,
                  item.tx_type === 'KELUAR' && styles.amountOut,
                  item.tx_type === 'MASUK' && styles.amountIn,
                ]}
              >
                {formatRupiah(item.amount)}
              </Text>
              <TouchableOpacity onPress={() => handleDelete(item)}>
                <Text style={styles.deleteText}>Hapus</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Modal Edit Transaksi */}
      <Modal
        visible={editingTx !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setEditingTx(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Transaksi</Text>

            <Text style={styles.inputLabel}>Tipe</Text>
            <View style={styles.chipWrap}>
              {TX_TYPES.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.filterChip, editType === t && styles.filterChipActive]}
                  onPress={() => setEditType(t)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      editType === t && styles.filterTextActive,
                    ]}
                  >
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Nominal (Rp)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={editAmountRaw}
              onChangeText={setEditAmountRaw}
            />

            <Text style={styles.inputLabel}>Kategori</Text>
            <TextInput
              style={styles.input}
              value={editCategory}
              onChangeText={setEditCategory}
            />
            <View style={[styles.chipWrap, { marginTop: 6 }]}>
              {PRESET_CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.filterChip,
                    editCategory === c && styles.filterChipActive,
                  ]}
                  onPress={() => setEditCategory(c)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      editCategory === c && styles.filterTextActive,
                    ]}
                  >
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Metode</Text>
            <View style={styles.chipWrap}>
              {PAYMENT_METHODS.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.filterChip, editMethod === m && styles.filterChipActive]}
                  onPress={() => setEditMethod(m)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      editMethod === m && styles.filterTextActive,
                    ]}
                  >
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Akun Sumber</Text>
            <View style={styles.chipWrap}>
              {accounts.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[
                    styles.filterChip,
                    editSource === a.id && styles.filterChipActive,
                  ]}
                  onPress={() => setEditSource(a.id)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      editSource === a.id && styles.filterTextActive,
                    ]}
                  >
                    {a.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {(editType === 'TRANSFER' ||
              editType === 'PIUTANG' ||
              editType === 'PELUNASAN') && (
              <>
                <Text style={styles.inputLabel}>Akun Tujuan</Text>
                <View style={styles.chipWrap}>
                  {accounts.map((a) => (
                    <TouchableOpacity
                      key={a.id}
                      style={[
                        styles.filterChip,
                        editTarget === a.id && styles.filterChipActive,
                      ]}
                      onPress={() => setEditTarget(a.id)}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          editTarget === a.id && styles.filterTextActive,
                        ]}
                      >
                        {a.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <View style={styles.rowTwo}>
              <View style={styles.flexOne}>
                <Text style={styles.inputLabel}>Tanggal</Text>
                <TextInput
                  style={styles.input}
                  value={editDate}
                  onChangeText={setEditDate}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.inputLabel}>Jam</Text>
                <TextInput
                  style={styles.input}
                  value={editTime}
                  onChangeText={setEditTime}
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Catatan</Text>
            <TextInput
              style={styles.input}
              value={editNote}
              onChangeText={setEditNote}
              placeholder="Opsional"
            />

            <View style={styles.modalActions}>
              <View />
              <View style={styles.modalRightBtns}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setEditingTx(null)}
                >
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleSaveEdit}
                  disabled={savingEdit}
                >
                  <Text style={styles.saveModalBtnText}>
                    {savingEdit ? 'Menyimpan...' : 'Simpan'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal Settings Keamanan & GitHub Sync */}
      <Modal
        visible={settingsOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <Text style={styles.modalTitle}>Pengaturan Tampilan, Keamanan & Sync</Text>

            <Text style={styles.sectionDivider}>Tampilan Aplikasi</Text>
            <Text style={styles.inputLabel}>Mode Tema (otomatis tersimpan)</Text>
            <View style={styles.chipWrap}>
              {THEME_MODE_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.filterChip,
                    themeMode === opt.value && styles.filterChipActive,
                  ]}
                  onPress={() => setThemeMode(opt.value)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      themeMode === opt.value && styles.filterTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.sectionDivider}>Keamanan Aplikasi</Text>
            <Text style={styles.inputLabel}>Auto-Lock saat keluar aplikasi</Text>
            <View style={styles.chipWrap}>
              {AUTO_LOCK_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.seconds}
                  style={[
                    styles.filterChip,
                    autoLockSec === opt.seconds && styles.filterChipActive,
                  ]}
                  onPress={() => setAutoLockSec(opt.seconds)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      autoLockSec === opt.seconds && styles.filterTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Ganti PIN 6 Digit (opsional)</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Password lokal saat ini"
            />
            <TextInput
              style={[styles.input, { marginTop: 6 }]}
              keyboardType="numeric"
              secureTextEntry
              maxLength={6}
              value={newPin}
              onChangeText={(t) => setNewPin(t.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="PIN baru (6 digit)"
            />

            <Text style={styles.sectionDivider}>
              Backup &amp; Perlindungan Data
            </Text>
            <Text style={styles.modalSub}>
              Ekspor seluruh akun, transaksi, &amp; pengaturan (tanpa token/API
              key) ke file JSON disertai checksum SHA-256 sebelum ganti HP atau
              update aplikasi.
            </Text>
            <TouchableOpacity
              style={[styles.actionBtn, styles.pullBtn, { marginTop: 4 }]}
              onPress={async () => {
                try {
                  const res = await exportFullBackupJsonAndShare();
                  Alert.alert(
                    'Backup Siap',
                    `${res.accountCount} akun & ${res.txCount} transaksi berhasil dikemas ke ${res.fileName}.`
                  );
                } catch (err: any) {
                  Alert.alert(
                    'Backup Gagal',
                    err?.message ?? 'Tidak dapat membuat backup JSON.'
                  );
                }
              }}
            >
              <Ionicons name="shield-checkmark-outline" size={15} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Ekspor Backup Lengkap (JSON)</Text>
            </TouchableOpacity>

            <Text style={styles.sectionDivider}>Opsi Developer (Lanjutan)</Text>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 6,
              }}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.inputLabel, { marginTop: 0 }]}>
                  Aktifkan Mode Developer
                </Text>
                <Text style={styles.modalSub}>
                  Tampilkan fitur opsional GitHub Sync (PAT) &amp; OCR.space API key.
                  Pengguna biasa tidak perlu mengaktifkan ini.
                </Text>
              </View>
              <Switch
                value={devMode}
                onValueChange={handleToggleDevMode}
                trackColor={{ false: colors.borderStrong, true: colors.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            {devMode && (
              <>
                <Text style={styles.sectionDivider}>
                  Sync GitHub Private Repo (Opsional)
                </Text>
                <Text style={styles.modalSub}>
                  Cocok untuk backup lintas HP atau analisis Python. Setiap
                  pengguna bisa memakai repo private &amp; token masing-masing.
                </Text>

                <Text style={styles.inputLabel}>Username / Owner GitHub</Text>
                <TextInput
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={owner}
                  onChangeText={setOwner}
                  placeholder="Mis. KizunaK15"
                  placeholderTextColor={colors.textMuted}
                />

                <Text style={styles.inputLabel}>Nama Repo Private</Text>
                <TextInput
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={repo}
                  onChangeText={setRepo}
                  placeholder="Mis. ExpoGoFinanceTrackerSync"
                  placeholderTextColor={colors.textMuted}
                />

                <Text style={styles.inputLabel}>Path File CSV</Text>
                <TextInput
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={filePath}
                  onChangeText={setFilePath}
                  placeholderTextColor={colors.textMuted}
                />

                <Text style={styles.inputLabel}>Personal Access Token (PAT)</Text>
                <TextInput
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  value={token}
                  onChangeText={setToken}
                  placeholder="github_pat_..."
                  placeholderTextColor={colors.textMuted}
                />

                <Text style={styles.sectionDivider}>
                  OCR Screenshot Struk (Opsional)
                </Text>
                <Text style={styles.modalSub}>
                  Daftar API key gratis di ocr.space untuk scan foto/screenshot.
                  Disimpan aman di expo-secure-store (tidak pernah di-hardcode).
                  Kosongkan jika hanya memakai mode Tempel Teks offline.
                </Text>
                <Text style={styles.inputLabel}>OCR.space API Key</Text>
                <TextInput
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  value={ocrApiKey}
                  onChangeText={setOcrApiKey}
                  placeholder="K8..."
                  placeholderTextColor={colors.textMuted}
                />
              </>
            )}

            <View style={styles.modalActions}>
              {devMode ? (
                <TouchableOpacity
                  style={styles.clearBtn}
                  onPress={handleClearSettings}
                >
                  <Text style={styles.clearBtnText}>Hapus Token</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}
              <View style={styles.modalRightBtns}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setSettingsOpen(false)}
                >
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleSaveSettings}
                  disabled={savingSettings}
                >
                  <Text style={styles.saveModalBtnText}>
                    {savingSettings ? 'Menyimpan...' : 'Simpan'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg },
    actionBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 6,
    },
    actionBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      borderRadius: 10,
      paddingVertical: 10,
    },
    exportBtn: { backgroundColor: '#0284C7' },
    syncBtn: { backgroundColor: colors.isDark ? '#1E293B' : '#0B1120' },
    pullBtn: { backgroundColor: '#059669' },
    actionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
    iconBtn: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: 10,
      padding: 9,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surface,
      marginHorizontal: 14,
      marginTop: 4,
      paddingHorizontal: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: { flex: 1, paddingVertical: 8, fontSize: 14, color: colors.text },
    filterStrip: { maxHeight: 38, marginTop: 8 },
    accountFilterStrip: { maxHeight: 36, marginTop: 4, marginBottom: 4 },
    filterStripContent: { paddingHorizontal: 14, gap: 6, alignItems: 'center' },
    filterChip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: 16,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    filterChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    filterText: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
    filterTextActive: { color: colors.onAccent },
    accChip: {
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    accChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    accChipText: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    accChipTextActive: { color: colors.onAccent },
    listContent: { padding: 14, paddingTop: 4 },
    emptyText: { textAlign: 'center', color: colors.textMuted, marginTop: 40 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 14,
      marginBottom: 10,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardLeft: { flex: 1, paddingRight: 10 },
    category: { fontSize: 15, fontWeight: '600', color: colors.text },
    meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    cardRight: { alignItems: 'flex-end' },
    amount: { fontSize: 15, fontWeight: '700', color: colors.text },
    amountOut: { color: colors.danger },
    amountIn: { color: colors.success },
    deleteText: { fontSize: 12, color: colors.danger, marginTop: 6 },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.modalOverlay,
      justifyContent: 'center',
      padding: 18,
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 18,
      borderWidth: colors.isDark ? 1 : 0,
      borderColor: colors.border,
    },
    modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
    modalSub: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
      marginBottom: 6,
    },
    sectionDivider: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.accent,
      marginTop: 14,
      marginBottom: 4,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 10,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
      marginTop: 8,
      marginBottom: 4,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontSize: 14,
      color: colors.text,
    },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    rowTwo: { flexDirection: 'row', gap: 8 },
    flexOne: { flex: 1 },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 18,
    },
    modalRightBtns: { flexDirection: 'row', gap: 8 },
    clearBtn: { paddingVertical: 8, paddingHorizontal: 4 },
    clearBtnText: { color: colors.danger, fontSize: 13, fontWeight: '600' },
    cancelBtn: {
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelBtnText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    saveModalBtn: {
      paddingVertical: 9,
      paddingHorizontal: 16,
      borderRadius: 10,
      backgroundColor: '#059669',
    },
    saveModalBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  });

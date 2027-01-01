import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  addAccount,
  deleteAccount,
  getDashboardSummary,
  reconcileAccountBalance,
  setSetting,
  updateAccount,
} from '../db/queries';
import {
  ACCOUNT_PRESETS,
  ACCOUNT_TYPE_LABELS,
  AccountType,
  AccountWithBalance,
  DashboardSummary,
} from '../types/finance';
import { ThemeColors, useTheme } from '../theme/ThemeContext';

function formatRupiah(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(amount).toLocaleString('id-ID')}`;
}

function getAccountIcon(type: AccountType): keyof typeof Ionicons.glyphMap {
  if (type === 'BANK') return 'business-outline';
  if (type === 'EWALLET') return 'phone-portrait-outline';
  if (type === 'CASH') return 'cash-outline';
  if (type === 'DEBT') return 'alert-circle-outline';
  return 'people-outline';
}

const ACCOUNT_TYPES: AccountType[] = [
  'BANK',
  'EWALLET',
  'CASH',
  'RECEIVABLE',
  'DEBT',
];

export default function DashboardScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Modal Tambah / Edit Akun (Bank / E-Wallet / Tunai / Piutang)
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountWithBalance | null>(
    null
  );
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('EWALLET');
  const [accBalanceRaw, setAccBalanceRaw] = useState('0');
  const [savingAcc, setSavingAcc] = useState(false);

  // Modal Budget & Siklus
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetRaw, setBudgetRaw] = useState('');
  const [paydayRaw, setPaydayRaw] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  const loadData = useCallback(async () => {
    const data = await getDashboardSummary();
    setSummary(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const openAddAccountModal = () => {
    setEditingAccount(null);
    setAccName('');
    setAccType('EWALLET');
    setAccBalanceRaw('0');
    setAccountModalOpen(true);
  };

  const openEditAccountModal = (acc: AccountWithBalance) => {
    setEditingAccount(acc);
    setAccName(acc.name);
    setAccType(acc.type);
    setAccBalanceRaw(String(acc.current_balance));
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async () => {
    const name = accName.trim();
    if (!name) {
      Alert.alert('Nama kosong', 'Masukkan nama Bank, E-Wallet, atau Tunai.');
      return;
    }
    const parsedBalance = Number.parseInt(
      accBalanceRaw.replace(/[^0-9-]/g, ''),
      10
    );
    const safeBalance = Number.isFinite(parsedBalance) ? parsedBalance : 0;

    setSavingAcc(true);
    try {
      if (editingAccount) {
        await updateAccount(editingAccount.id, { name, type: accType });
        await reconcileAccountBalance(editingAccount.id, safeBalance);
      } else {
        await addAccount({ name, type: accType, initial_balance: safeBalance });
      }
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      setAccountModalOpen(false);
      await loadData();
    } catch (err: any) {
      Alert.alert('Gagal menyimpan akun', err?.message ?? 'Terjadi kesalahan.');
    } finally {
      setSavingAcc(false);
    }
  };

  const handleDeleteAccount = () => {
    if (!editingAccount) return;
    Alert.alert(
      'Hapus Akun',
      `Yakin ingin menghapus "${editingAccount.name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount(editingAccount.id);
              setAccountModalOpen(false);
              await loadData();
            } catch (err: any) {
              Alert.alert(
                'Tidak dapat dihapus',
                err?.message ?? 'Akun masih digunakan.'
              );
            }
          },
        },
      ]
    );
  };

  const openBudgetModal = () => {
    if (!summary) return;
    setBudgetRaw(String(summary.monthlyBudget));
    setPaydayRaw(String(summary.paydayDay));
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = async () => {
    const parsedBudget = Number.parseInt(budgetRaw.replace(/[^0-9]/g, ''), 10);
    const parsedPayday = Number.parseInt(paydayRaw.replace(/[^0-9]/g, ''), 10);

    setSavingBudget(true);
    try {
      if (Number.isFinite(parsedBudget) && parsedBudget > 0) {
        await setSetting('monthly_budget', String(parsedBudget));
      }
      if (
        Number.isFinite(parsedPayday) &&
        parsedPayday >= 1 &&
        parsedPayday <= 28
      ) {
        await setSetting('payday_day', String(parsedPayday));
      }
      setBudgetModalOpen(false);
      await loadData();
    } finally {
      setSavingBudget(false);
    }
  };

  if (!summary) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText}>Memuat ringkasan kas...</Text>
      </View>
    );
  }

  const isOverQuota = summary.todayExpense > summary.dailySafeQuota;
  const dailyPct =
    summary.dailySafeQuota > 0
      ? Math.min(1, summary.todayExpense / summary.dailySafeQuota)
      : 1;
  const budgetPct =
    summary.monthlyBudget > 0
      ? Math.min(1, summary.cycleExpense / summary.monthlyBudget)
      : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroLabel}>Total Kas Aktif</Text>
          <View style={styles.syncPill}>
            <Ionicons
              name={
                summary.lastSyncAt
                  ? 'cloud-done-outline'
                  : 'cloud-offline-outline'
              }
              size={12}
              color="#38BDF8"
            />
            <Text style={styles.syncPillText}>
              {summary.lastSyncAt ? summary.lastSyncAt : 'Offline'}
            </Text>
          </View>
        </View>
        <Text style={styles.heroAmount}>{formatRupiah(summary.activeCash)}</Text>

        <View style={styles.breakdownRow}>
          <View style={styles.breakdownPill}>
            <Text style={styles.breakdownLabel}>Bank</Text>
            <Text style={styles.breakdownVal}>
              {formatRupiah(summary.bankTotal)}
            </Text>
          </View>
          <View style={styles.breakdownPill}>
            <Text style={styles.breakdownLabel}>E-Wallet</Text>
            <Text style={styles.breakdownVal}>
              {formatRupiah(summary.ewalletTotal)}
            </Text>
          </View>
          <View style={styles.breakdownPill}>
            <Text style={styles.breakdownLabel}>Tunai</Text>
            <Text style={styles.breakdownVal}>
              {formatRupiah(summary.cashTotal)}
            </Text>
          </View>
        </View>

        <View style={styles.quotaDivider} />

        <Text style={styles.quotaLabel}>
          Kuota Aman / Hari ({summary.daysLeftToPayday} hari menuju tgl{' '}
          {summary.paydayDay})
        </Text>
        <Text style={styles.quotaAmount}>
          {formatRupiah(summary.dailySafeQuota)}
        </Text>
      </View>

      <View
        style={[
          styles.statusCard,
          isOverQuota ? styles.statusOver : styles.statusSafe,
        ]}
      >
        <View style={styles.statusHeader}>
          <Text style={styles.statusTitle}>Pengeluaran Riil Hari Ini</Text>
          <Text
            style={[
              styles.statusAmount,
              isOverQuota ? styles.textOver : styles.textSafe,
            ]}
          >
            {formatRupiah(summary.todayExpense)}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(dailyPct * 100)}%`,
                backgroundColor: isOverQuota ? '#DC2626' : '#059669',
              },
            ]}
          />
        </View>
        <Text style={styles.statusSub}>
          {isOverQuota
            ? 'Hari ini di atas kuota aman — coba rem pengeluaran kecil besok.'
            : `${Math.round(dailyPct * 100)}% dari kuota harian terpakai.`}
        </Text>
        <Text style={[styles.statusSub, { marginTop: 3 }]}>
          Rata-rata 7 hari terakhir: {formatRupiah(summary.last7DaysAvg)}/hari
          {' '}({formatRupiah(summary.last7DaysExpense)} total)
        </Text>
      </View>

      <TouchableOpacity
        style={styles.budgetCard}
        onPress={openBudgetModal}
        activeOpacity={0.8}
      >
        <View style={styles.statusHeader}>
          <Text style={styles.budgetTitle}>
            Siklus sejak {summary.cycleStartDate}
          </Text>
          <Text style={styles.budgetValue}>{Math.round(budgetPct * 100)}%</Text>
        </View>
        <Text style={styles.budgetSub}>
          {formatRupiah(summary.cycleExpense)} /{' '}
          {formatRupiah(summary.monthlyBudget)} · ketuk untuk ubah
        </Text>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(budgetPct * 100)}%`,
                backgroundColor: budgetPct > 0.85 ? '#DC2626' : '#0284C7',
              },
            ]}
          />
        </View>
      </TouchableOpacity>

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Bank, E-Wallet & Tunai</Text>
        <TouchableOpacity style={styles.addAccBtn} onPress={openAddAccountModal}>
          <Ionicons name="add-circle-outline" size={16} color="#0284C7" />
          <Text style={styles.addAccText}>Tambah Akun</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.accountList}>
        {summary.accounts.map((acc, idx) => (
          <TouchableOpacity
            key={acc.id}
            style={[
              styles.accountRow,
              idx === summary.accounts.length - 1 && styles.accountRowLast,
            ]}
            onPress={() => openEditAccountModal(acc)}
          >
            <View style={styles.accountLeft}>
              <Ionicons
                name={getAccountIcon(acc.type)}
                size={18}
                color={
                  acc.type === 'RECEIVABLE'
                    ? colors.warning
                    : acc.type === 'DEBT'
                      ? colors.danger
                      : colors.accent
                }
              />
              <View>
                <Text style={styles.accountName}>{acc.name}</Text>
                <Text style={styles.accountTypeTag}>
                  {ACCOUNT_TYPE_LABELS[acc.type]} · {acc.tx_count} transaksi
                </Text>
              </View>
            </View>
            <View style={styles.accountRight}>
              <Text
                style={[
                  styles.accountBalance,
                  acc.type === 'RECEIVABLE' && styles.piutangText,
                  acc.type === 'DEBT' && { color: colors.danger },
                ]}
              >
                {formatRupiah(acc.current_balance)}
              </Text>
              <Ionicons name="create-outline" size={15} color="#9CA3AF" />
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {summary.categoryTotals.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Pengeluaran per Kategori</Text>
          <View style={styles.catCard}>
            {summary.categoryTotals.map((cat) => (
              <View key={cat.category} style={styles.catRow}>
                <View style={styles.catTop}>
                  <Text style={styles.catName}>
                    {cat.category} ({cat.count}x)
                  </Text>
                  <Text style={styles.catAmount}>{formatRupiah(cat.total)}</Text>
                </View>
                <View style={styles.catTrack}>
                  <View
                    style={[
                      styles.catFill,
                      { width: `${Math.max(4, Math.round(cat.ratio * 100))}%` },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </>
      )}

      <TouchableOpacity
        style={styles.quickBtn}
        onPress={() => navigation.navigate('Tambah')}
        activeOpacity={0.85}
      >
        <Text style={styles.quickBtnText}>+ Catat Transaksi</Text>
      </TouchableOpacity>

      {/* Modal Tambah / Edit Akun */}
      <Modal
        visible={accountModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setAccountModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingAccount ? 'Edit Akun & Koreksi Saldo' : 'Tambah Akun Baru'}
            </Text>
            <Text style={styles.modalSub}>
              {editingAccount
                ? 'Ubah nama/tipe atau koreksi saldo nyata (langsung memperbarui initial_balance).'
                : 'Pilih preset Bank / E-Wallet populer atau ketik nama bebas.'}
            </Text>

            {!editingAccount && (
              <View style={styles.presetWrap}>
                {ACCOUNT_PRESETS.map((p) => (
                  <TouchableOpacity
                    key={p.name}
                    style={[
                      styles.presetChip,
                      accName === p.name && styles.presetChipActive,
                    ]}
                    onPress={() => {
                      setAccName(p.name);
                      setAccType(p.type);
                    }}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        accName === p.name && styles.presetTextActive,
                      ]}
                    >
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.inputLabel}>Nama Akun</Text>
            <TextInput
              style={styles.input}
              value={accName}
              onChangeText={setAccName}
              placeholder="Mis. BCA / GoPay / DANA"
            />

            <Text style={styles.inputLabel}>Jenis Akun</Text>
            <View style={styles.chipRow}>
              {ACCOUNT_TYPES.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.chip, accType === t && styles.chipActive]}
                  onPress={() => setAccType(t)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      accType === t && styles.chipTextActive,
                    ]}
                  >
                    {ACCOUNT_TYPE_LABELS[t]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>
              {editingAccount ? 'Saldo Nyata Sekarang (Rp)' : 'Saldo Awal (Rp)'}
            </Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={accBalanceRaw}
              onChangeText={setAccBalanceRaw}
            />

            <View style={styles.modalActions}>
              {editingAccount ? (
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={handleDeleteAccount}
                >
                  <Text style={styles.deleteBtnText}>Hapus</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}
              <View style={styles.modalRightBtns}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setAccountModalOpen(false)}
                >
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleSaveAccount}
                  disabled={savingAcc}
                >
                  <Text style={styles.saveModalBtnText}>
                    {savingAcc ? 'Menyimpan...' : 'Simpan'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal Budget & Payday */}
      <Modal
        visible={budgetModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setBudgetModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Pengaturan Budget & Siklus</Text>

            <Text style={styles.inputLabel}>Budget Bulanan (Rp)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={budgetRaw}
              onChangeText={setBudgetRaw}
            />

            <Text style={styles.inputLabel}>Tanggal Reset Siklus (1–28)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={paydayRaw}
              onChangeText={setPaydayRaw}
            />

            <View style={styles.modalActions}>
              <View />
              <View style={styles.modalRightBtns}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setBudgetModalOpen(false)}
                >
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleSaveBudget}
                  disabled={savingBudget}
                >
                  <Text style={styles.saveModalBtnText}>
                    {savingBudget ? 'Menyimpan...' : 'Simpan'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg },
    content: { padding: 16, paddingBottom: 36 },
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.bg,
    },
    loadingText: { color: colors.textMuted, fontSize: 15 },
    heroCard: {
      backgroundColor: colors.heroBg,
      borderRadius: 18,
      padding: 20,
      marginBottom: 12,
      borderWidth: colors.isDark ? 1 : 0,
      borderColor: colors.heroBorder,
    },
    heroTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
      gap: 8,
    },
    heroLabel: { color: '#94A3B8', fontSize: 12, fontWeight: '500' },
    syncPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#111C33',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
    },
    syncPillText: { color: '#CBD5E1', fontSize: 10 },
    heroAmount: { color: '#F8FAFC', fontSize: 30, fontWeight: '800' },
    breakdownRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
    breakdownPill: {
      flex: 1,
      backgroundColor: '#111C33',
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    breakdownLabel: { color: '#64748B', fontSize: 10, fontWeight: '600' },
    breakdownVal: {
      color: '#E2E8F0',
      fontSize: 11,
      fontWeight: '700',
      marginTop: 1,
    },
    quotaDivider: { height: 1, backgroundColor: '#1E293B', marginVertical: 14 },
    quotaLabel: { color: '#94A3B8', fontSize: 12, marginBottom: 4 },
    quotaAmount: { color: '#38BDF8', fontSize: 22, fontWeight: '800' },
    statusCard: {
      borderRadius: 14,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
    },
    statusSafe: {
      backgroundColor: colors.successSoft,
      borderColor: colors.isDark ? 'rgba(52, 211, 153, 0.35)' : '#A7F3D0',
    },
    statusOver: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.isDark ? 'rgba(248, 113, 113, 0.35)' : '#FECACA',
    },
    statusHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    statusTitle: { color: colors.textSecondary, fontSize: 13, fontWeight: '500' },
    statusAmount: { fontSize: 18, fontWeight: '700' },
    textSafe: { color: colors.success },
    textOver: { color: colors.danger },
    progressTrack: {
      height: 8,
      backgroundColor: colors.isDark ? '#1E293B' : '#E2E8F0',
      borderRadius: 4,
      overflow: 'hidden',
      marginTop: 8,
    },
    progressFill: { height: 8, borderRadius: 4 },
    statusSub: { color: colors.textSecondary, fontSize: 12, marginTop: 6 },
    budgetCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    budgetTitle: { fontSize: 13, fontWeight: '600', color: colors.text },
    budgetValue: { fontSize: 13, fontWeight: '700', color: colors.accent },
    budgetSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 8,
    },
    addAccBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginBottom: 8,
    },
    addAccText: { fontSize: 13, fontWeight: '700', color: colors.accent },
    accountList: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      paddingHorizontal: 14,
      marginBottom: 18,
      borderWidth: 1,
      borderColor: colors.border,
    },
    accountRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    accountRowLast: { borderBottomWidth: 0 },
    accountLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    accountName: { fontSize: 14, color: colors.text, fontWeight: '600' },
    accountTypeTag: { fontSize: 11, color: colors.textMuted },
    accountRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    accountBalance: { fontSize: 14, color: colors.text, fontWeight: '700' },
    piutangText: { color: colors.warning },
    catCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      marginBottom: 18,
      gap: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    catRow: { gap: 4 },
    catTop: { flexDirection: 'row', justifyContent: 'space-between' },
    catName: { fontSize: 13, color: colors.textSecondary, fontWeight: '500' },
    catAmount: { fontSize: 13, color: colors.text, fontWeight: '700' },
    catTrack: {
      height: 6,
      backgroundColor: colors.isDark ? '#1E293B' : '#E2E8F0',
      borderRadius: 3,
      overflow: 'hidden',
    },
    catFill: { height: 6, backgroundColor: colors.accent, borderRadius: 3 },
    quickBtn: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: 'center',
    },
    quickBtnText: { color: colors.onAccent, fontSize: 16, fontWeight: '700' },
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
      marginTop: 4,
      marginBottom: 12,
    },
    presetWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 8,
    },
    presetChip: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderWidth: 1,
      borderColor: colors.border,
    },
    presetChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    presetText: { fontSize: 11, color: colors.textSecondary, fontWeight: '500' },
    presetTextActive: { color: colors.onAccent, fontWeight: '700' },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: {
      paddingVertical: 7,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.surfaceAlt,
    },
    chipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
    chipTextActive: { color: colors.onAccent },
    inputLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
      marginTop: 10,
      marginBottom: 4,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 14,
      color: colors.text,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 18,
    },
    modalRightBtns: { flexDirection: 'row', gap: 8 },
    deleteBtn: { paddingVertical: 8, paddingHorizontal: 4 },
    deleteBtnText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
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

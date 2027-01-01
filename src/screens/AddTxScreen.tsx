import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import { addTransaction, getAccounts, getSetting } from '../db/queries';
import { pickReceiptImage, runCloudOcrOnImage } from '../services/ocrService';
import { ParsedReceipt, parsePaymentReceiptText } from '../services/receiptParser';
import {
  ACCOUNT_TYPE_LABELS,
  Account,
  PAYMENT_METHODS,
  PaymentMethod,
  PRESET_CATEGORIES,
  TX_TYPES,
  TxType,
} from '../types/finance';
import { ThemeColors, useTheme } from '../theme/ThemeContext';

export default function AddTxScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [txType, setTxType] = useState<TxType>('KELUAR');
  const [amountRaw, setAmountRaw] = useState('');
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('TUNAI');
  const [category, setCategory] = useState<string>(PRESET_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [note, setNote] = useState('');
  const [overrideDate, setOverrideDate] = useState<string | null>(null);
  const [overrideTime, setOverrideTime] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // State OCR & Tempel Teks
  const [devMode, setDevMode] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [parsedPreview, setParsedPreview] = useState<ParsedReceipt | null>(null);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pastedText, setPastedText] = useState('');

  const loadAccounts = useCallback(async () => {
    const [list, devStr] = await Promise.all([
      getAccounts(),
      getSetting('developer_mode', '0'),
    ]);
    setAccounts(list);
    setDevMode(devStr === '1');

    const cashList = list.filter((a) => a.type !== 'RECEIVABLE');
    const receivableList = list.filter((a) => a.type === 'RECEIVABLE');

    if (list.length > 0 && !list.some((a) => a.id === sourceAccountId)) {
      const def = cashList[0]?.id ?? list[0].id;
      setSourceAccountId(def);
    }
    if (list.length > 0 && !list.some((a) => a.id === targetAccountId)) {
      const defTarget =
        receivableList[0]?.id ?? cashList[1]?.id ?? cashList[0]?.id ?? list[0].id;
      setTargetAccountId(defTarget);
    }
  }, [sourceAccountId, targetAccountId]);

  useFocusEffect(
    useCallback(() => {
      loadAccounts();
    }, [loadAccounts])
  );

  const applyParsedReceipt = (parsed: ParsedReceipt) => {
    setParsedPreview(parsed);
    setTxType(parsed.txType);
    if (parsed.amount !== null) {
      setAmountRaw(String(parsed.amount));
    }
    if (parsed.method) {
      setMethod(parsed.method);
    }
    if (parsed.matchedAccountId) {
      setSourceAccountId(parsed.matchedAccountId);
    }
    if (parsed.categoryHint) {
      if ((PRESET_CATEGORIES as readonly string[]).includes(parsed.categoryHint)) {
        setCategory(parsed.categoryHint);
        setCustomCategory('');
      } else {
        setCustomCategory(parsed.categoryHint);
      }
    }
    setNote(parsed.summaryNote);
    setOverrideDate(parsed.date);
    setOverrideTime(parsed.time);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  const handleScanImage = async (source: 'library' | 'camera') => {
    setScanning(true);
    try {
      const picked = await pickReceiptImage(source);
      if (!picked) return;
      const rawText = await runCloudOcrOnImage(picked);
      const parsed = parsePaymentReceiptText(rawText, accounts);
      applyParsedReceipt(parsed);
    } catch (err: any) {
      Alert.alert(
        'Scan Belum Berhasil',
        err?.message ?? 'Coba gunakan mode Tempel Teks (offline).'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleParsePastedText = () => {
    if (!pastedText.trim()) {
      Alert.alert('Teks kosong', 'Tempel teks struk, SMS bank, atau notifikasi pembayaran.');
      return;
    }
    const parsed = parsePaymentReceiptText(pastedText, accounts);
    applyParsedReceipt(parsed);
    setPastedText('');
    setPasteModalOpen(false);
  };

  const cashAccounts = accounts.filter(
    (a) => a.type !== 'RECEIVABLE' && a.type !== 'DEBT'
  );
  const receivableAccounts = accounts.filter((a) => a.type === 'RECEIVABLE');
  const debtAccounts = accounts.filter((a) => a.type === 'DEBT');

  const sourceChoices =
    txType === 'UTANG' && debtAccounts.length > 0
      ? debtAccounts
      : txType === 'PELUNASAN'
        ? [...receivableAccounts, ...cashAccounts]
        : cashAccounts.length > 0
          ? cashAccounts
          : accounts;

  const targetChoices =
    txType === 'PIUTANG' && receivableAccounts.length > 0
      ? receivableAccounts
      : txType === 'PELUNASAN'
        ? [...cashAccounts, ...debtAccounts]
        : cashAccounts.length > 0
          ? cashAccounts
          : accounts;

  const handleSelectType = (t: TxType) => {
    setTxType(t);
    if (t === 'TRANSFER') {
      setMethod('TRANSFER');
      if (cashAccounts.length >= 2) {
        setSourceAccountId(cashAccounts[0].id);
        setTargetAccountId(cashAccounts[1].id);
      }
    } else if (t === 'PIUTANG' && receivableAccounts.length > 0) {
      setTargetAccountId(receivableAccounts[0].id);
    } else if (t === 'UTANG') {
      if (debtAccounts.length > 0) {
        setSourceAccountId(debtAccounts[0].id);
      }
      if (cashAccounts.length > 0) {
        setTargetAccountId(cashAccounts[0].id);
      }
    } else if (t === 'PELUNASAN') {
      if (receivableAccounts.length > 0) {
        setSourceAccountId(receivableAccounts[0].id);
        if (cashAccounts.length > 0) setTargetAccountId(cashAccounts[0].id);
      } else if (debtAccounts.length > 0 && cashAccounts.length > 0) {
        setSourceAccountId(cashAccounts[0].id);
        setTargetAccountId(debtAccounts[0].id);
      }
    }
  };

  const handleSave = async () => {
    const cleaned = amountRaw.replace(/[^0-9]/g, '');
    const amount = Number.parseInt(cleaned, 10);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Nominal tidak valid', 'Masukkan nominal Rupiah lebih dari 0.');
      return;
    }

    if (!sourceAccountId) {
      Alert.alert(
        'Belum ada akun',
        'Tambahkan minimal 1 akun Bank/E-Wallet/Tunai di Dashboard terlebih dahulu.'
      );
      return;
    }

    const needsTarget =
      txType === 'TRANSFER' ||
      txType === 'PIUTANG' ||
      txType === 'UTANG' ||
      txType === 'PELUNASAN';
    if (needsTarget && (!targetAccountId || sourceAccountId === targetAccountId)) {
      Alert.alert(
        'Akun tujuan tidak valid',
        'Pilih akun tujuan yang berbeda dari akun sumber.'
      );
      return;
    }

    const finalCategory =
      txType === 'TRANSFER'
        ? customCategory.trim() || 'Pindah Saldo / Transfer'
        : txType === 'PIUTANG'
          ? customCategory.trim() || 'Piutang / Pinjaman'
          : txType === 'UTANG'
            ? customCategory.trim() || 'Utang / Pinjaman Masuk'
            : txType === 'PELUNASAN'
              ? customCategory.trim() || 'Pelunasan'
              : customCategory.trim() || category;

    setSaving(true);
    try {
      await addTransaction({
        date: overrideDate ?? undefined,
        time: overrideTime ?? undefined,
        tx_type: txType,
        category: finalCategory,
        amount,
        method,
        source_account_id: sourceAccountId,
        target_account_id: needsTarget ? targetAccountId : null,
        note,
      });
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      setAmountRaw('');
      setCustomCategory('');
      setNote('');
      setOverrideDate(null);
      setOverrideTime(null);
      setParsedPreview(null);
      navigation.navigate('Dashboard');
    } catch (err: any) {
      Alert.alert('Gagal menyimpan', err?.message ?? 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Smart Scan / OCR Bar */}
      <View style={styles.scanCard}>
        <Text style={styles.scanTitle}>
          {devMode
            ? 'Deteksi Otomatis Struk / Screenshot'
            : 'Deteksi Cepat dari Teks Struk (Offline)'}
        </Text>
        <Text style={styles.scanSub}>
          {devMode
            ? 'Mode Developer aktif: mendukung scan OCR.space & tempel teks offline.'
            : 'Salin teks notifikasi m-Banking, e-Wallet, atau hasil Google Lens — langsung terisi otomatis tanpa API.'}
        </Text>
        <View style={styles.scanRow}>
          {devMode && (
            <>
              <TouchableOpacity
                style={styles.scanBtn}
                onPress={() => handleScanImage('library')}
                disabled={scanning}
              >
                <Ionicons name="image-outline" size={16} color="#FFFFFF" />
                <Text style={styles.scanBtnText}>Galeri</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.scanBtn}
                onPress={() => handleScanImage('camera')}
                disabled={scanning}
              >
                <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
                <Text style={styles.scanBtnText}>Kamera</Text>
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity
            style={[styles.scanBtn, devMode && styles.scanBtnOffline]}
            onPress={() => setPasteModalOpen(true)}
            disabled={scanning}
          >
            <Ionicons
              name="clipboard-outline"
              size={16}
              color={devMode ? '#38BDF8' : '#FFFFFF'}
            />
            <Text
              style={
                devMode ? styles.scanBtnTextOffline : styles.scanBtnText
              }
            >
              {devMode ? 'Tempel Teks' : 'Tempel Teks Struk / Notifikasi (Gratis)'}
            </Text>
          </TouchableOpacity>
        </View>
        {scanning && (
          <View style={styles.scanningRow}>
            <ActivityIndicator size="small" color="#38BDF8" />
            <Text style={styles.scanningText}>Membaca teks pembayaran...</Text>
          </View>
        )}
      </View>

      {parsedPreview && (
        <View style={styles.previewBanner}>
          <View style={styles.previewTop}>
            <Text style={styles.previewTitle}>
              Terdeteksi ({parsedPreview.confidence})
            </Text>
            <TouchableOpacity onPress={() => setParsedPreview(null)}>
              <Text style={styles.previewClose}>Tutup</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.previewDetail}>
            Platform: {parsedPreview.platformHint ?? '-'} · Metode:{' '}
            {parsedPreview.method ?? '-'} · Tanggal:{' '}
            {overrideDate ?? 'hari ini'} {overrideTime ?? ''}
          </Text>
          <Text style={styles.previewHint}>
            Silakan periksa kembali nominal & kategori di bawah sebelum Simpan.
          </Text>
        </View>
      )}

      <Text style={styles.label}>Tipe Transaksi</Text>
      <View style={styles.chipRow}>
        {TX_TYPES.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.chip, txType === t && styles.chipActive]}
            onPress={() => handleSelectType(t)}
          >
            <Text style={[styles.chipText, txType === t && styles.chipTextActive]}>
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Nominal (Rp)</Text>
      <TextInput
        style={styles.amountInput}
        keyboardType="numeric"
        placeholder="0"
        placeholderTextColor={colors.textMuted}
        value={amountRaw}
        onChangeText={setAmountRaw}
      />

      <Text style={styles.label}>
        {txType === 'UTANG'
          ? 'Akun Utang (Sumber Pinjaman)'
          : txType === 'PELUNASAN'
            ? 'Akun Sumber (Piutang / Kas)'
            : 'Akun Sumber (Bank / E-Wallet / Tunai)'}
      </Text>
      <View style={styles.chipRow}>
        {sourceChoices.map((acc) => (
          <TouchableOpacity
            key={acc.id}
            style={[styles.chip, sourceAccountId === acc.id && styles.chipActive]}
            onPress={() => {
              setSourceAccountId(acc.id);
              if (acc.type === 'EWALLET') setMethod('EWALLET');
              else if (acc.type === 'CASH') setMethod('TUNAI');
            }}
          >
            <Text
              style={[
                styles.chipText,
                sourceAccountId === acc.id && styles.chipTextActive,
              ]}
            >
              {acc.name} · {ACCOUNT_TYPE_LABELS[acc.type]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {(txType === 'TRANSFER' ||
        txType === 'PIUTANG' ||
        txType === 'UTANG' ||
        txType === 'PELUNASAN') && (
        <>
          <Text style={styles.label}>Akun Tujuan</Text>
          <View style={styles.chipRow}>
            {targetChoices.map((acc) => (
              <TouchableOpacity
                key={acc.id}
                style={[
                  styles.chip,
                  targetAccountId === acc.id && styles.chipActive,
                ]}
                onPress={() => setTargetAccountId(acc.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    targetAccountId === acc.id && styles.chipTextActive,
                  ]}
                >
                  {acc.name} · {ACCOUNT_TYPE_LABELS[acc.type]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={styles.label}>Metode</Text>
      <View style={styles.chipRow}>
        {PAYMENT_METHODS.map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.chip, method === m && styles.chipActive]}
            onPress={() => setMethod(m)}
          >
            <Text style={[styles.chipText, method === m && styles.chipTextActive]}>
              {m}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {(txType === 'KELUAR' || txType === 'MASUK') && (
        <>
          <Text style={styles.label}>Kategori Preset</Text>
          <View style={styles.chipRow}>
            {PRESET_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.chip,
                  !customCategory && category === cat && styles.chipActive,
                ]}
                onPress={() => {
                  setCategory(cat);
                  setCustomCategory('');
                }}
              >
                <Text
                  style={[
                    styles.chipText,
                    !customCategory && category === cat && styles.chipTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={styles.label}>Kategori Kustom (opsional)</Text>
      <TextInput
        style={styles.noteInput}
        placeholder="Mis. Top up GoPay / Bayar Kos"
        placeholderTextColor={colors.textMuted}
        value={customCategory}
        onChangeText={setCustomCategory}
      />

      <Text style={styles.label}>Catatan (opsional)</Text>
      <TextInput
        style={styles.noteInput}
        placeholder="Mis. Makan siang bareng teman"
        placeholderTextColor={colors.textMuted}
        value={note}
        onChangeText={setNote}
      />

      <TouchableOpacity
        style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveBtnText}>
          {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
        </Text>
      </TouchableOpacity>

      {/* Modal Tempel Teks Offline */}
      <Modal
        visible={pasteModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setPasteModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Tempel Teks Pembayaran (Offline)</Text>
            <Text style={styles.modalSub}>
              Salin teks dari e-receipt, notifikasi bank/e-wallet, atau hasil
              Google Lens lalu tempel di sini.
            </Text>
            <TextInput
              style={styles.pasteInput}
              multiline
              textAlignVertical="top"
              placeholder={'Contoh:\nPembayaran QRIS Berhasil\nKolu Coffee\nTotal: Rp 24.000\n31 Des 2026 15:20\nSumber: Mandiri'}
              placeholderTextColor={colors.textMuted}
              value={pastedText}
              onChangeText={setPastedText}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setPasteModalOpen(false)}
              >
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.parseBtn}
                onPress={handleParsePastedText}
              >
                <Text style={styles.parseBtnText}>Deteksi Otomatis</Text>
              </TouchableOpacity>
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
    scanCard: {
      backgroundColor: colors.heroBg,
      borderRadius: 14,
      padding: 14,
      marginBottom: 8,
      borderWidth: colors.isDark ? 1 : 0,
      borderColor: colors.heroBorder,
    },
    scanTitle: { fontSize: 14, fontWeight: '700', color: '#F8FAFC' },
    scanSub: { fontSize: 11, color: '#94A3B8', marginTop: 2, marginBottom: 10 },
    scanRow: { flexDirection: 'row', gap: 6 },
    scanBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: '#0284C7',
      borderRadius: 10,
      paddingVertical: 9,
    },
    scanBtnOffline: {
      backgroundColor: '#111C33',
      borderWidth: 1,
      borderColor: '#38BDF8',
    },
    scanBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    scanBtnTextOffline: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
    scanningRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
    },
    scanningText: { color: '#CBD5E1', fontSize: 12 },
    previewBanner: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 12,
      padding: 12,
      marginBottom: 6,
    },
    previewTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    previewTitle: { fontSize: 13, fontWeight: '700', color: colors.accentText },
    previewClose: { fontSize: 12, fontWeight: '600', color: colors.accent },
    previewDetail: { fontSize: 12, color: colors.text, marginTop: 4 },
    previewHint: { fontSize: 11, color: colors.textMuted, marginTop: 3 },
    label: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
      marginTop: 12,
      marginBottom: 6,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
    chipTextActive: { color: colors.onAccent, fontWeight: '700' },
    amountInput: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 26,
      fontWeight: '700',
      color: colors.text,
    },
    noteInput: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 15,
      color: colors.text,
    },
    saveBtn: {
      backgroundColor: '#059669',
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: 'center',
      marginTop: 22,
    },
    saveBtnDisabled: { opacity: 0.6 },
    saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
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
    modalTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
    modalSub: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 4,
      marginBottom: 10,
    },
    pasteInput: {
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      padding: 12,
      minHeight: 140,
      fontSize: 14,
      color: colors.text,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 8,
      marginTop: 14,
    },
    cancelBtn: {
      paddingVertical: 10,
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
    parseBtn: {
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 10,
      backgroundColor: colors.accent,
    },
    parseBtnText: { color: colors.onAccent, fontSize: 13, fontWeight: '700' },
  });

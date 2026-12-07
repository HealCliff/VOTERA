import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AdminSessionNotice } from '@/src/components/AdminSessionNotice';
import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { ConfirmModal } from '@/src/components/ConfirmModal';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { FormModal } from '@/src/components/FormModal';
import { Input } from '@/src/components/Input';
import { LoadingState } from '@/src/components/LoadingState';
import { Notice } from '@/src/components/Notice';
import { NumberTile } from '@/src/components/NumberTile';
import { ProgressBar } from '@/src/components/ProgressBar';
import { ContentWidth, Screen } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { clearVoteToken } from '@/src/data/preferences';
import { isDemoMode, repository } from '@/src/data/repository';
import type { Candidate } from '@/src/data/types';
import { useNotice } from '@/src/hooks/useNotice';
import { useAdminExit } from '@/src/hooks/useAdminExit';
import { useAdminSession } from '@/src/hooks/useAdminSession';
import { useStats, useVotingData } from '@/src/hooks/useVotingData';
import { colors, fonts, spacing } from '@/src/theme';
import { formatLongDateTime, pad2 } from '@/src/utils/format';
import { isResultLocked } from '@/src/utils/election';
import { pickCandidatePhoto } from '@/src/utils/photo';

type FormState = {
  nama: string;
  nomorUrut: string;
  visi: string;
  fotoUrl: string | null;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

export default function AdminKandidatScreen() {
  const exitAdmin = useAdminExit();
  const adminSession = useAdminSession();
  const { candidates, election, loading, refreshing, error, refresh } = useVotingData();
  const stats = useStats();
  const { notice, showNotice } = useNotice();
  const locked = isResultLocked(election);

  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(null);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);
  const [form, setForm] = useState<FormState>({
    nama: '',
    nomorUrut: '',
    visi: '',
    fotoUrl: null,
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [deletingCandidate, setDeletingCandidate] = useState<Candidate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [noticeTitle, setNoticeTitle] = useState('Data diperbarui');

  const [resetVisible, setResetVisible] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const resultById = useMemo(
    () => new Map(stats.hasil.map((candidate) => [candidate.id, candidate])),
    [stats.hasil],
  );

  function openAdd() {
    if (locked) return;
    const nextNomor = candidates.reduce((highest, candidate) => Math.max(highest, candidate.nomorUrut), 0) + 1;
    setEditingCandidate(null);
    setForm({ nama: '', nomorUrut: String(nextNomor), visi: '', fotoUrl: null });
    setFieldErrors({});
    setFormError(null);
    setPhotoError(null);
    setFormMode('add');
  }

  function openEdit(candidate: Candidate) {
    if (locked) return;
    setEditingCandidate(candidate);
    setForm({
      nama: candidate.nama,
      nomorUrut: String(candidate.nomorUrut),
      visi: candidate.visi,
      fotoUrl: candidate.fotoUrl ?? null,
    });
    setFieldErrors({});
    setFormError(null);
    setPhotoError(null);
    setFormMode('edit');
  }

  function closeForm() {
    if (saving) return;
    setFormMode(null);
    setEditingCandidate(null);
    setPhotoError(null);
  }

  function updateField(field: keyof FormState, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    }
    if (formError) setFormError(null);
  }

  async function choosePhoto() {
    if (pickingPhoto) return;
    setPickingPhoto(true);
    setPhotoError(null);
    try {
      const result = await pickCandidatePhoto();
      if (result.status === 'picked') {
        setForm((previous) => ({ ...previous, fotoUrl: result.dataUri }));
      } else if (result.status === 'error') {
        setPhotoError(result.message);
      }
    } finally {
      setPickingPhoto(false);
    }
  }

  function removePhoto() {
    setForm((previous) => ({ ...previous, fotoUrl: null }));
    setPhotoError(null);
  }

  function validate(): boolean {
    const next: FieldErrors = {};
    const nomor = Number(form.nomorUrut);
    if (form.nama.trim().length < 2) next.nama = 'Nama kandidat minimal 2 karakter.';
    if (!Number.isInteger(nomor) || nomor < 1) {
      next.nomorUrut = 'Nomor urut harus bilangan bulat minimal 1.';
    } else if (
      candidates.some(
        (candidate) =>
          candidate.nomorUrut === nomor && candidate.id !== editingCandidate?.id,
      )
    ) {
      next.nomorUrut = 'Nomor urut sudah dipakai kandidat lain.';
    }
    if (form.visi.trim().length < 8) next.visi = 'Tulis visi singkat minimal 8 karakter.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function saveCandidate() {
    if (saving || !formMode || !validate()) return;
    setSaving(true);
    setFormError(null);
    const nama = form.nama.trim();
    const payload = {
      nama,
      nomorUrut: Number(form.nomorUrut),
      visi: form.visi.trim(),
      fotoUrl: form.fotoUrl,
    };
    try {
      if (formMode === 'edit' && editingCandidate) {
        await repository.updateCandidate(editingCandidate.id, payload);
        setNoticeTitle('Kandidat diperbarui');
        showNotice(`${nama} diperbarui.`);
      } else {
        await repository.addCandidate(payload);
        setNoticeTitle('Kandidat ditambahkan');
        showNotice(`${nama} ditambahkan sebagai kandidat nomor ${pad2(Number(form.nomorUrut))}.`);
      }
      setFormMode(null);
      setEditingCandidate(null);
      setForm({ nama: '', nomorUrut: '', visi: '', fotoUrl: null });
      setPhotoError(null);
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : 'Kandidat gagal disimpan.');
    } finally {
      setSaving(false);
    }
  }

  function openDelete(candidate: Candidate) {
    if (locked) return;
    setDeletingCandidate(candidate);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!deletingCandidate || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const nama = deletingCandidate.nama;
    try {
      await repository.deleteCandidate(deletingCandidate.id);
      setDeletingCandidate(null);
      setNoticeTitle('Kandidat dihapus');
      showNotice(`${nama} dihapus dari daftar kandidat.`);
    } catch (deleteFailure) {
      setDeleteError(
        deleteFailure instanceof Error ? deleteFailure.message : 'Kandidat gagal dihapus.',
      );
    } finally {
      setDeleting(false);
    }
  }

  async function resetDemo() {
    if (resetting) return;
    setResetting(true);
    setResetError(null);
    try {
      await repository.resetDemo();
      await clearVoteToken();
      setResetVisible(false);
      setNoticeTitle('Data demo');
      showNotice('Data demo dikembalikan ke contoh awal: 6 pemilih, 4 kandidat, dan belum ada suara.');
    } catch (resetFailure) {
      setResetError(
        resetFailure instanceof Error ? resetFailure.message : 'Data demo gagal direset.',
      );
    } finally {
      setResetting(false);
    }
  }

  return (
    <Screen>
      <ContentWidth>
        <FlatList
          data={candidates}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.header}>
              <AppHeader
                eyebrow={adminSession ? `Admin · ${adminSession.nama}` : 'Admin'}
                title="Kandidat"
                subtitle="Kelola kandidat dan pantau perolehan suaranya."
                onExit={exitAdmin}
                exitLabel="Keluar petugas"
              />

              <AdminSessionNotice />

              {locked ? (
                <Notice
                  tone="info"
                  title="Data kandidat terkunci (read-only)"
                  message={`Hasil resmi disahkan${
                    election?.disahkanPada ? ` pada ${formatLongDateTime(election.disahkanPada)}` : ''
                  }. Daftar kandidat tidak dapat diubah atau dihapus.`}
                />
              ) : null}

              {notice ? <Notice tone="success" title={noticeTitle} message={notice} /> : null}

              <View style={styles.toolbar}>
                <SectionHeader
                  title="Daftar kandidat"
                  caption={`${candidates.length} kandidat, ${stats.totalSuara} suara sah, ${stats.suaraTidakSah} tidak sah.`}
                  right={locked ? <Badge label="Read-only" tone="primary" /> : undefined}
                />
                {!locked ? (
                  <Button
                    title="+ Tambah kandidat"
                    variant="secondary"
                    size="sm"
                    fullWidth={false}
                    onPress={openAdd}
                    accessibilityLabel="Tambah kandidat"
                  />
                ) : null}
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const result = resultById.get(item.id);
            return (
              <CandidateCard
                candidate={item}
                locked={locked}
                suara={result?.suara ?? 0}
                persentase={result?.persentase ?? 0}
                peringkat={result?.peringkat ?? 0}
                onEdit={() => openEdit(item)}
                onDelete={() => openDelete(item)}
              />
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            loading && candidates.length === 0 ? (
              <LoadingState label="Memuat kandidat" />
            ) : error && candidates.length === 0 ? (
              <ErrorState message={error} onRetry={() => void refresh()} />
            ) : (
              <EmptyState
                title="Belum ada kandidat"
                description={
                  locked
                    ? 'Tidak ada kandidat yang tercatat pada pemilihan ini.'
                    : 'Tambahkan kandidat supaya pemilih punya pilihan saat mengirim suara.'
                }
                actionLabel={locked ? undefined : 'Tambah kandidat'}
                onAction={locked ? undefined : openAdd}
              />
            )
          }
          ListFooterComponent={
            isDemoMode ? (
              <View style={styles.footer}>
                <Card tone="danger" style={styles.resetCard}>
                  <Text style={styles.resetTitle}>Reset data demo</Text>
                  <Text style={styles.resetText}>
                    Kembalikan pemilih, kandidat, dan suara ke kondisi contoh awal. Tindakan ini
                    menghapus semua vote yang sudah masuk.
                  </Text>
                  <Button
                    title="Reset data demo"
                    variant="danger"
                    onPress={() => {
                      setResetError(null);
                      setResetVisible(true);
                    }}
                  />
                </Card>
              </View>
            ) : undefined
          }
        />
      </ContentWidth>

      <FormModal
        visible={formMode !== null}
        title={formMode === 'edit' ? 'Ubah kandidat' : 'Tambah kandidat'}
        description={
          formMode === 'edit'
            ? 'Perbarui nama, nomor urut, dan visi kandidat. Suara yang sudah masuk tetap menempel pada kandidat ini.'
            : 'Nomor urut dipakai sebagai identitas kandidat di surat suara digital.'
        }
        submitLabel={formMode === 'edit' ? 'Simpan perubahan' : 'Simpan kandidat'}
        submitting={saving}
        error={formError}
        onClose={closeForm}
        onSubmit={() => void saveCandidate()}
      >
        <Input
          label="Nama lengkap"
          placeholder="Contoh: Nadia Kusuma"
          value={form.nama}
          onChangeText={(value) => updateField('nama', value)}
          error={fieldErrors.nama}
          autoCapitalize="words"
          returnKeyType="next"
        />
        <Input
          label="Nomor urut"
          placeholder="Contoh: 5"
          value={form.nomorUrut}
          onChangeText={(value) => updateField('nomorUrut', value.replace(/[^0-9]/g, ''))}
          error={fieldErrors.nomorUrut}
          keyboardType="number-pad"
          maxLength={2}
          returnKeyType="next"
        />
        <View style={styles.photoField}>
          <Text style={styles.photoLabel}>Foto kandidat</Text>
          <View style={styles.photoRow}>
            <Avatar
              nama={form.nama.trim() || 'Kandidat'}
              fotoUrl={form.fotoUrl}
              size={72}
            />
            <View style={styles.photoActions}>
              <Button
                title={form.fotoUrl ? 'Ganti foto' : 'Pilih foto'}
                size="sm"
                variant="secondary"
                fullWidth={false}
                onPress={() => void choosePhoto()}
                loading={pickingPhoto}
                accessibilityLabel={
                  form.fotoUrl ? 'Ganti foto kandidat' : 'Pilih foto kandidat'
                }
              />
              {form.fotoUrl ? (
                <Button
                  title="Hapus foto"
                  size="sm"
                  variant="ghost"
                  fullWidth={false}
                  onPress={removePhoto}
                  accessibilityLabel="Hapus foto kandidat"
                />
              ) : null}
            </View>
          </View>
          <Text style={styles.photoHint}>
            Foto opsional. Tanpa foto, kartu memakai inisial nama. Foto disimpan di perangkat untuk
            demo dan dipindah ke storage saat Fase 2.
          </Text>
          {photoError ? (
            <Text style={styles.photoError} accessibilityLiveRegion="polite">
              {photoError}
            </Text>
          ) : null}
        </View>
        <Input
          label="Visi singkat"
          placeholder="Tulis satu kalimat visi kandidat"
          value={form.visi}
          onChangeText={(value) => updateField('visi', value)}
          error={fieldErrors.visi}
          multiline
          numberOfLines={3}
          style={styles.visiInput}
          textAlignVertical="top"
        />
      </FormModal>

      <ConfirmModal
        visible={deletingCandidate !== null}
        title="Hapus kandidat?"
        message={
          deletingCandidate
            ? `${deletingCandidate.nama} akan dihapus dari daftar kandidat. Tindakan ini tidak bisa dibatalkan.`
            : ''
        }
        confirmLabel="Ya, hapus kandidat"
        cancelLabel="Batal"
        tone="danger"
        loading={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleting) {
            setDeletingCandidate(null);
            setDeleteError(null);
          }
        }}
      />

      <ConfirmModal
        visible={resetVisible}
        title="Reset data demo?"
        message="Semua suara dihapus dan data pemilih serta kandidat kembali ke contoh awal. Tindakan ini tidak bisa dibatalkan."
        confirmLabel="Ya, reset data"
        cancelLabel="Batal"
        tone="danger"
        loading={resetting}
        error={resetError}
        onConfirm={() => void resetDemo()}
        onCancel={() => {
          if (!resetting) {
            setResetVisible(false);
            setResetError(null);
          }
        }}
      />
    </Screen>
  );
}

function CandidateCard({
  candidate,
  locked,
  suara,
  persentase,
  peringkat,
  onEdit,
  onDelete,
}: {
  candidate: Candidate;
  locked: boolean;
  suara: number;
  persentase: number;
  peringkat: number;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isTop = peringkat === 1 && suara > 0;
  const deleteDisabled = suara > 0;
  return (
    <Card style={styles.candidateCard}>
      <View style={styles.candidateHeader}>
        <NumberTile value={candidate.nomorUrut} size="md" tone={isTop ? 'solid' : 'outline'} />
        <Avatar nama={candidate.nama} fotoUrl={candidate.fotoUrl} size={42} />
        <View style={styles.candidateIdentity}>
          <Text style={styles.candidateName} numberOfLines={1}>
            {candidate.nama}
          </Text>
          <Text style={styles.candidateMeta}>Nomor urut {pad2(candidate.nomorUrut)}</Text>
        </View>
        {isTop ? <Badge label="Teratas" tone="success" /> : null}
      </View>

      <Text style={styles.candidateVisi}>{candidate.visi}</Text>

      <View style={styles.voteRow}>
        <View style={styles.voteCountRow}>
          <Text style={styles.voteCount}>{suara}</Text>
          <Text style={styles.voteLabel}>suara</Text>
        </View>
        <Text style={styles.votePercent}>{persentase}%</Text>
      </View>
      <ProgressBar value={persentase} height={8} label={`Perolehan suara ${candidate.nama}`} />

      {!locked ? (
        <View style={styles.cardActions}>
          {deleteDisabled ? (
            <Text style={styles.actionHint}>Sudah ada suara, kandidat tidak bisa dihapus.</Text>
          ) : null}
          <View style={styles.actionButtons}>
            <Button
              title="Ubah"
              size="sm"
              variant="secondary"
              fullWidth={false}
              onPress={onEdit}
              accessibilityLabel={`Ubah ${candidate.nama}`}
            />
            <Button
              title="Hapus"
              size="sm"
              variant="danger"
              fullWidth={false}
              disabled={deleteDisabled}
              onPress={onDelete}
              accessibilityLabel={`Hapus ${candidate.nama}`}
              accessibilityHint={
                deleteDisabled ? 'Kandidat sudah punya suara sehingga tidak bisa dihapus' : undefined
              }
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 8,
  },
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  toolbar: {
    gap: spacing.md,
  },
  candidateCard: {
    gap: spacing.md,
  },
  cardActions: {
    gap: spacing.sm,
  },
  actionHint: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  candidateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  candidateIdentity: {
    flex: 1,
    gap: 2,
  },
  candidateName: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
  candidateMeta: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  candidateVisi: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.text,
  },
  voteRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  voteCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  voteCount: {
    fontFamily: fonts.extrabold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  voteLabel: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  votePercent: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  separator: {
    height: spacing.md,
  },
  footer: {
    paddingTop: spacing.xl,
  },
  resetCard: {
    gap: spacing.sm,
  },
  resetTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 21,
    color: colors.dangerInk,
  },
  resetText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.dangerInk,
  },
  visiInput: {
    minHeight: 88,
    paddingTop: 12,
  },
  photoField: {
    gap: spacing.sm,
  },
  photoLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  photoActions: {
    flex: 1,
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  photoHint: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  photoError: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.dangerInk,
  },
});

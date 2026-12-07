import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AdminSessionNotice } from '@/src/components/AdminSessionNotice';
import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { Button } from '@/src/components/Button';
import { ConfirmModal } from '@/src/components/ConfirmModal';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { FilterChip } from '@/src/components/FilterChip';
import { FormModal } from '@/src/components/FormModal';
import { Input } from '@/src/components/Input';
import { LoadingState } from '@/src/components/LoadingState';
import { Notice } from '@/src/components/Notice';
import { ContentWidth, Screen } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { repository } from '@/src/data/repository';
import type { Voter } from '@/src/data/types';
import { useNotice } from '@/src/hooks/useNotice';
import { useAdminExit } from '@/src/hooks/useAdminExit';
import { useAdminSession } from '@/src/hooks/useAdminSession';
import { useVotingData } from '@/src/hooks/useVotingData';
import { colors, fonts, radius, spacing } from '@/src/theme';
import { formatLongDateTime, formatShortDateTime, isValidUid, normalizeUid } from '@/src/utils/format';
import { isResultLocked } from '@/src/utils/election';

type Filter = 'semua' | 'sudah' | 'belum';

type FormState = {
  nim: string;
  nama: string;
  kelas: string;
  uid: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

export default function AdminPemilihScreen() {
  const exitAdmin = useAdminExit();
  const adminSession = useAdminSession();
  const { voters, candidates, election, loading, refreshing, error, refresh } = useVotingData();
  const { notice, showNotice } = useNotice();
  const locked = isResultLocked(election);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('semua');
  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(null);
  const [editingVoter, setEditingVoter] = useState<Voter | null>(null);
  const [form, setForm] = useState<FormState>({ nim: '', nama: '', kelas: '', uid: '' });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingVoter, setDeletingVoter] = useState<Voter | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [noticeTitle, setNoticeTitle] = useState('Pemilih ditambahkan');

  const candidateNames = useMemo(
    () => new Map(candidates.map((candidate) => [candidate.id, candidate.nama])),
    [candidates],
  );

  const sudahVote = voters.filter((voter) => voter.sudahVote).length;
  const belumVote = voters.length - sudahVote;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return voters.filter((voter) => {
      const matchesQuery =
        !needle ||
        voter.nama.toLowerCase().includes(needle) ||
        voter.nim.includes(needle) ||
        voter.uid.toLowerCase().includes(needle) ||
        voter.kelas.toLowerCase().includes(needle);
      const matchesFilter =
        filter === 'semua' ||
        (filter === 'sudah' ? voter.sudahVote : !voter.sudahVote);
      return matchesQuery && matchesFilter;
    });
  }, [voters, query, filter]);

  function openAdd() {
    if (locked) return;
    setEditingVoter(null);
    setForm({ nim: '', nama: '', kelas: '', uid: '' });
    setFieldErrors({});
    setFormError(null);
    setFormMode('add');
  }

  function openEdit(voter: Voter) {
    if (locked) return;
    setEditingVoter(voter);
    setForm({ nim: voter.nim, nama: voter.nama, kelas: voter.kelas, uid: voter.uid });
    setFieldErrors({});
    setFormError(null);
    setFormMode('edit');
  }

  function closeForm() {
    if (saving) return;
    setFormMode(null);
    setEditingVoter(null);
  }

  function updateField(field: keyof FormState, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    }
    if (formError) setFormError(null);
  }

  function validate(): boolean {
    const next: FieldErrors = {};
    if (!/^\d{6,16}$/.test(form.nim)) next.nim = 'NIM harus berupa 6-16 angka.';
    if (form.nama.trim().length < 2) next.nama = 'Nama minimal 2 karakter.';
    if (!form.kelas.trim()) next.kelas = 'Kelas wajib diisi.';
    if (!isValidUid(form.uid)) next.uid = 'UID harus 4-32 karakter hex, contoh A1B2C3D4.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function saveVoter() {
    if (saving || !formMode || !validate()) return;
    setSaving(true);
    setFormError(null);
    const nama = form.nama.trim();
    const payload = {
      nim: form.nim.trim(),
      uid: normalizeUid(form.uid),
      nama,
      kelas: form.kelas.trim(),
    };
    try {
      if (formMode === 'edit' && editingVoter) {
        await repository.updateVoter(editingVoter.uid, payload);
        setNoticeTitle('Pemilih diperbarui');
        showNotice(`${nama} diperbarui.`);
      } else {
        await repository.addVoter(payload);
        setNoticeTitle('Pemilih ditambahkan');
        showNotice(`${nama} ditambahkan ke daftar pemilih dan langsung bisa dipakai untuk tap kartu.`);
      }
      setFormMode(null);
      setEditingVoter(null);
      setForm({ nim: '', nama: '', kelas: '', uid: '' });
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : 'Pemilih gagal disimpan.');
    } finally {
      setSaving(false);
    }
  }

  function openDelete(voter: Voter) {
    if (locked) return;
    setDeletingVoter(voter);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!deletingVoter || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const nama = deletingVoter.nama;
    try {
      await repository.deleteVoter(deletingVoter.uid);
      setDeletingVoter(null);
      setNoticeTitle('Pemilih dihapus');
      showNotice(`${nama} dihapus dari daftar pemilih.`);
    } catch (deleteFailure) {
      setDeleteError(
        deleteFailure instanceof Error ? deleteFailure.message : 'Pemilih gagal dihapus.',
      );
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setQuery('');
    setFilter('semua');
  }

  const uidLocked = formMode === 'edit' && !!editingVoter?.sudahVote;

  return (
    <Screen>
      <ContentWidth>
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.uid}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
                title="Data pemilih"
                subtitle="Pantau status dan pilihan setiap pemilih."
                onExit={exitAdmin}
                exitLabel="Keluar petugas"
              />

              <AdminSessionNotice />

              {locked ? (
                <Notice
                  tone="info"
                  title="Data pemilih terkunci (read-only)"
                  message={`Hasil resmi disahkan${
                    election?.disahkanPada ? ` pada ${formatLongDateTime(election.disahkanPada)}` : ''
                  }. Penambahan, perubahan, dan penghapusan pemilih dinonaktifkan.`}
                />
              ) : null}

              {notice ? <Notice tone="success" title={noticeTitle} message={notice} /> : null}

              <Input
                label="Cari pemilih"
                placeholder="Nama, NIM, kelas, atau UID"
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                returnKeyType="search"
              />

              <View style={styles.chips} accessibilityRole="tablist">
                <FilterChip
                  label={`Semua (${voters.length})`}
                  active={filter === 'semua'}
                  onPress={() => setFilter('semua')}
                />
                <FilterChip
                  label={`Sudah (${sudahVote})`}
                  active={filter === 'sudah'}
                  onPress={() => setFilter('sudah')}
                />
                <FilterChip
                  label={`Belum (${belumVote})`}
                  active={filter === 'belum'}
                  onPress={() => setFilter('belum')}
                />
              </View>

              <View style={styles.toolbar}>
                <Text style={styles.toolbarText}>
                  {filtered.length} dari {voters.length} pemilih ditampilkan
                </Text>
                {!locked ? (
                  <Button
                    title="+ Tambah pemilih"
                    variant="secondary"
                    size="sm"
                    fullWidth={false}
                    onPress={openAdd}
                    accessibilityLabel="Tambah pemilih"
                  />
                ) : (
                  <Badge label="Read-only" tone="primary" />
                )}
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <VoterCard
              voter={item}
              locked={locked}
              candidateName={
                item.candidateId
                  ? (candidateNames.get(item.candidateId) ?? '-')
                  : item.sudahVote
                    ? 'Suara tidak sah'
                    : '-'
              }
              onEdit={() => openEdit(item)}
              onDelete={() => openDelete(item)}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            loading && voters.length === 0 ? (
              <LoadingState label="Memuat data pemilih" />
            ) : error && voters.length === 0 ? (
              <ErrorState message={error} onRetry={() => void refresh()} />
            ) : voters.length === 0 ? (
              <EmptyState
                title="Belum ada pemilih"
                description={
                  locked
                    ? 'Tidak ada pemilih yang tercatat pada pemilihan ini.'
                    : 'Tambahkan pemilih pertama supaya kartu bisa dipakai di layar scan.'
                }
                actionLabel={locked ? undefined : 'Tambah pemilih'}
                onAction={locked ? undefined : openAdd}
              />
            ) : (
              <EmptyState
                title="Tidak ada yang cocok"
                description="Ubah kata kunci atau reset filter untuk melihat semua pemilih."
                actionLabel="Reset filter"
                onAction={resetFilters}
              />
            )
          }
          ListFooterComponent={<View style={styles.listFooter} />}
        />
      </ContentWidth>

      <FormModal
        visible={formMode !== null}
        title={formMode === 'edit' ? 'Ubah pemilih' : 'Tambah pemilih'}
        description={
          formMode === 'edit'
            ? 'Perbarui data pemilih. UID hanya bisa diubah selama pemilih belum memilih.'
            : 'UID disimpan dalam uppercase hex. Pemilih baru masuk ke antrean kartu yang bisa ditap.'
        }
        submitLabel={formMode === 'edit' ? 'Simpan perubahan' : 'Simpan pemilih'}
        submitting={saving}
        error={formError}
        onClose={closeForm}
        onSubmit={() => void saveVoter()}
      >
        <Input
          label="NIM"
          placeholder="Contoh: 2210510007"
          value={form.nim}
          onChangeText={(value) => updateField('nim', value.replace(/[^0-9]/g, ''))}
          error={fieldErrors.nim}
          keyboardType="number-pad"
          maxLength={16}
          returnKeyType="next"
        />
        <Input
          label="Nama lengkap"
          placeholder="Contoh: Alya Rahmawati"
          value={form.nama}
          onChangeText={(value) => updateField('nama', value)}
          error={fieldErrors.nama}
          autoCapitalize="words"
          returnKeyType="next"
        />
        <Input
          label="Kelas"
          placeholder="Contoh: TI-3A"
          value={form.kelas}
          onChangeText={(value) => updateField('kelas', value)}
          error={fieldErrors.kelas}
          returnKeyType="next"
        />
        <Input
          label="UID kartu"
          placeholder="Contoh: A1B2C3D4"
          value={form.uid}
          onChangeText={(value) => updateField('uid', value.toUpperCase())}
          error={fieldErrors.uid}
          hint={
            uidLocked
              ? 'UID terkunci karena pemilih sudah memilih.'
              : '4-32 karakter hex, tanpa spasi. Disimpan uppercase.'
          }
          containerStyle={uidLocked ? styles.lockedField : undefined}
          editable={!uidLocked}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={32}
          returnKeyType="done"
          onSubmitEditing={() => void saveVoter()}
        />
      </FormModal>

      <ConfirmModal
        visible={deletingVoter !== null}
        title="Hapus pemilih?"
        message={
          deletingVoter
            ? `${deletingVoter.nama} akan dihapus dari daftar kartu. Tindakan ini tidak bisa dibatalkan.`
            : ''
        }
        confirmLabel="Ya, hapus pemilih"
        cancelLabel="Batal"
        tone="danger"
        loading={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleting) {
            setDeletingVoter(null);
            setDeleteError(null);
          }
        }}
      />
    </Screen>
  );
}

function VoterCard({
  voter,
  locked,
  candidateName,
  onEdit,
  onDelete,
}: {
  voter: Voter;
  locked: boolean;
  candidateName: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const deleteDisabled = voter.sudahVote;
  return (
    <View style={styles.card}>
      <View
        accessible
        accessibilityLabel={`${voter.nama}, NIM ${voter.nim}, ${voter.kelas}, UID ${voter.uid}, ${
          voter.sudahVote ? 'sudah voting' : 'belum voting'
        }, waktu ${formatShortDateTime(voter.votedAt)}, pilihan ${candidateName}`}
        style={styles.cardInfo}
      >
        <View style={styles.cardHeader}>
          <Avatar nama={voter.nama} size={42} />
          <View style={styles.cardIdentity}>
            <Text style={styles.cardName} numberOfLines={1}>
              {voter.nama}
            </Text>
            <Text style={styles.cardClass} numberOfLines={1}>
              NIM {voter.nim} {'·'} {voter.kelas}
            </Text>
          </View>
          <Badge
            label={voter.sudahVote ? 'Sudah vote' : 'Belum vote'}
            tone={voter.sudahVote ? 'success' : 'neutral'}
          />
        </View>

        <View style={styles.uidRow}>
          <Text style={styles.uidLabel}>UID</Text>
          <Text style={styles.uidValue}>{voter.uid}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.metaGrid}>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Waktu vote</Text>
            <Text style={styles.metaValue}>{formatShortDateTime(voter.votedAt)}</Text>
          </View>
          <View style={[styles.metaCell, styles.metaCellRight]}>
            <Text style={styles.metaLabel}>Pilihan</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {candidateName}
            </Text>
          </View>
        </View>
      </View>

      {!locked ? (
        <View style={styles.cardActions}>
          {deleteDisabled ? (
            <Text style={styles.actionHint}>Sudah memilih, data tidak bisa dihapus.</Text>
          ) : null}
          <View style={styles.actionButtons}>
            <Button
              title="Ubah"
              size="sm"
              variant="secondary"
              fullWidth={false}
              onPress={onEdit}
              accessibilityLabel={`Ubah ${voter.nama}`}
            />
            <Button
              title="Hapus"
              size="sm"
              variant="danger"
              fullWidth={false}
              disabled={deleteDisabled}
              onPress={onDelete}
              accessibilityLabel={`Hapus ${voter.nama}`}
              accessibilityHint={
                deleteDisabled ? 'Pemilih sudah memilih sehingga data tidak bisa dihapus' : undefined
              }
            />
          </View>
        </View>
      ) : null}
    </View>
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
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  toolbarText: {
    flexShrink: 1,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  cardInfo: {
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cardIdentity: {
    flex: 1,
    gap: 2,
  },
  cardName: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.text,
  },
  cardClass: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  uidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  uidLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    color: colors.muted,
  },
  uidValue: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  metaCellRight: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    paddingLeft: spacing.md,
  },
  metaLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  metaValue: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text,
  },
  separator: {
    height: spacing.sm,
  },
  lockedField: {
    opacity: 0.6,
  },
  listFooter: {
    height: spacing.xl,
  },
});

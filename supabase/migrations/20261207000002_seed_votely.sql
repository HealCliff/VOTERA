-- Seed initial Votely data for Phase 2 testing (idempotent)

insert into public.elections (id, nama, status, dibuka_pada)
values (
  '00000000-0000-4000-8000-000000000001',
  'Pemilihan Ketua BEM 2026',
  'open',
  now()
)
on conflict (id) do nothing;

insert into public.candidates (id, nama, nomor_urut, visi, foto_url)
values
  (
    '00000000-0000-4000-8000-000000000101',
    'Nadia Kusuma',
    1,
    'Transparansi anggaran BEM dan kanal aspirasi mingguan.',
    null
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'Rizky Aditya',
    2,
    'Beasiswa tepat sasaran dan pendampingan kompetisi mahasiswa.',
    null
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'Salsabila Putri',
    3,
    'Fasilitas belajar 24 jam dan transportasi kampus yang aman.',
    null
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    'Yoga Saputra',
    4,
    'Ruang lebih luas untuk komunitas dan kegiatan mahasiswa.',
    null
  )
on conflict (nomor_urut) do nothing;

insert into public.voters (uid, nim, nama, kelas, sudah_vote, aktif)
values
  ('A1B2C3D4', '2210510001', 'Alya Rahmawati', 'TI-3A', false, true),
  ('5E6F7A8B', '2210510002', 'Bagas Pratama', 'TI-3A', false, true),
  ('9C0D1E2F', '2210510003', 'Citra Lestari', 'SI-2B', false, true),
  ('3A4B5C6D', '2210510004', 'Dimas Nugroho', 'TI-3B', false, true),
  ('7E8F9A0B', '2210510005', 'Eka Putri', 'SI-2B', false, true),
  ('1C2D3E4F', '2210510006', 'Fajar Maulana', 'TI-3B', false, true)
on conflict (uid) do nothing;

insert into public.kiosk_devices (id, label, secret_hash, aktif, last_seen_at)
values (
  'KIOSK-01',
  'Bilik Utama 01',
  encode(sha256('votely-kiosk-01-dev-secret'::bytea), 'hex'),
  true,
  now()
)
on conflict (id) do nothing;

select private.refresh_stats_snapshot();

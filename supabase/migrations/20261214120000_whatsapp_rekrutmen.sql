-- ============================================================================
-- Migrasi Fitur WhatsApp Outreach Rekrutmen (Template Pesan & Log Pengiriman)
-- Khusus dikelola oleh Super Admin & HCM (public.cek_pengguna_berhak()).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.template_whatsapp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  kategori TEXT NOT NULL DEFAULT 'umum' CHECK (
    kategori IN ('wawancara', 'screening', 'penawaran', 'penolakan', 'umum')
  ),
  isi TEXT NOT NULL,
  aktif BOOLEAN NOT NULL DEFAULT true,
  dibuat_oleh UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.log_whatsapp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lamaran_id INT REFERENCES public.lamaran(id) ON DELETE SET NULL,
  nama_penerima TEXT NOT NULL,
  nomor_tujuan TEXT NOT NULL,
  isi_pesan TEXT NOT NULL,
  metode TEXT NOT NULL DEFAULT 'wa_web' CHECK (
    metode IN ('wa_web', 'fonnte', 'meta_cloud')
  ),
  status TEXT NOT NULL DEFAULT 'terkirim' CHECK (
    status IN ('terbuka', 'terkirim', 'gagal')
  ),
  galat TEXT,
  dikirim_oleh UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  dikirim_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_log_whatsapp_lamaran
  ON public.log_whatsapp(lamaran_id, dikirim_pada DESC);

CREATE INDEX IF NOT EXISTS idx_log_whatsapp_waktu
  ON public.log_whatsapp(dikirim_pada DESC);

ALTER TABLE public.template_whatsapp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_whatsapp ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_hcm_kelola_template_whatsapp" ON public.template_whatsapp;
CREATE POLICY "admin_hcm_kelola_template_whatsapp"
  ON public.template_whatsapp
  FOR ALL
  TO authenticated
  USING (public.cek_pengguna_berhak())
  WITH CHECK (public.cek_pengguna_berhak());

DROP POLICY IF EXISTS "admin_hcm_kelola_log_whatsapp" ON public.log_whatsapp;
CREATE POLICY "admin_hcm_kelola_log_whatsapp"
  ON public.log_whatsapp
  FOR ALL
  TO authenticated
  USING (public.cek_pengguna_berhak())
  WITH CHECK (public.cek_pengguna_berhak());

-- Seed 5 template pesan HR standar Yayasan Hasnur Centre (idempoten)
INSERT INTO public.template_whatsapp (nama, kategori, isi)
SELECT v.nama, v.kategori, v.isi
FROM (
  VALUES
    (
      'Undangan Wawancara Online (Zoom / Meet)',
      'wawancara',
      E'Halo {nama},\n\nTerima kasih telah melamar posisi *{posisi}* di Yayasan Hasnur Centre.\n\nKami mengundang Anda untuk mengikuti tahap *Wawancara Online* pada:\n📅 Hari/Tanggal: {tanggal}\n⏰ Waktu: {jam} WITA\n🔗 Tautan Meeting: {lokasi}\n\nMohon konfirmasi kehadiran Anda dengan membalas pesan ini. Terima kasih.\n\nSalam hangat,\nTim Human Capital — Yayasan Hasnur Centre'
    ),
    (
      'Undangan Wawancara Tatap Muka',
      'wawancara',
      E'Halo {nama},\n\nSelamat! Lamaran Anda untuk posisi *{posisi}* di Yayasan Hasnur Centre melaju ke tahap *Wawancara Tatap Muka*.\n\n📅 Hari/Tanggal: {tanggal}\n⏰ Waktu: {jam} WITA\n📍 Lokasi: {lokasi}\n\nMohon hadir 15 menit lebih awal dan konfirmasi kehadiran Anda melalui balasan pesan ini.\n\nSalam hangat,\nTim Human Capital — Yayasan Hasnur Centre'
    ),
    (
      'Konfirmasi Berkas & Screening Awal',
      'screening',
      E'Halo {nama},\n\nPerkenalkan, kami dari Tim Human Capital Yayasan Hasnur Centre terkait lamaran Anda pada posisi *{posisi}*.\n\nApakah Anda bersedia meluangkan waktu sekitar 10–15 menit untuk sesi perkenalan singkat pada {tanggal} pukul {jam} WITA?\n\nTerima kasih.'
    ),
    (
      'Pemberitahuan Tahap Offering',
      'penawaran',
      E'Halo {nama},\n\nSelamat! Setelah melalui rangkaian seleksi untuk posisi *{posisi}* di Yayasan Hasnur Centre, kami mengundang Anda untuk sesi penyampaian penawaran kerja (Offering) pada:\n📅 Hari/Tanggal: {tanggal}\n⏰ Waktu: {jam} WITA\n📍 Lokasi/Tautan: {lokasi}\n\nMohon konfirmasi kesediaan waktu Anda. Terima kasih.'
    ),
    (
      'Pemberitahuan Hasil Seleksi (Belum Lolos)',
      'penolakan',
      E'Halo {nama},\n\nTerima kasih atas waktu dan antusiasme Anda mengikuti proses seleksi posisi *{posisi}* di Yayasan Hasnur Centre.\n\nSetelah pertimbangan menyeluruh, saat ini kami belum dapat melanjutkan lamaran Anda ke tahap berikutnya. Data Anda tetap kami simpan untuk peluang lain yang sesuai di masa mendatang.\n\nSemoga sukses selalu.\nTim Human Capital — Yayasan Hasnur Centre'
    )
) AS v(nama, kategori, isi)
WHERE NOT EXISTS (
  SELECT 1 FROM public.template_whatsapp t WHERE t.nama = v.nama
);

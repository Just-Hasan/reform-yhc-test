-- ============================================================================
-- Migrasi Modul Penilaian 360° Re:Form YHC
-- - Layer Master Instrumen (instrumen_360, dimensi, butir, terbuka, penilai_tetap)
-- - Layer Operasional Siklus & Immutable Snapshot (siklus_360, peserta, penilai, penugasan)
-- - Layer Keamanan & Audit (otp_360, audit_360)
-- - 3 Fungsi RPC Atomik (deploy snapshot, simpan penugasan, buka kunci + audit)
-- - Seed idempoten "Instrumen Kepemimpinan YHC 2026"
-- ============================================================================

-- Helper trigger updated_at standar
CREATE OR REPLACE FUNCTION public.set_updated_at_360()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- A. LAYER MASTER INSTRUMEN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.instrumen_360 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  deskripsi TEXT,
  skala_min INT NOT NULL DEFAULT 1,
  skala_max INT NOT NULL DEFAULT 6,
  jangkar_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  aktif BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_instrumen_360_skala CHECK (skala_min >= 1 AND skala_max > skala_min AND skala_max <= 10)
);

CREATE TRIGGER trg_instrumen_360_updated_at
  BEFORE UPDATE ON public.instrumen_360
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_360();

CREATE TABLE IF NOT EXISTS public.instrumen_360_dimensi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrumen_id UUID NOT NULL REFERENCES public.instrumen_360(id) ON DELETE CASCADE,
  kode TEXT NOT NULL,
  nama TEXT NOT NULL,
  prolog TEXT,
  urutan INT NOT NULL DEFAULT 1,
  aktif BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT uq_instrumen_360_dimensi_kode UNIQUE (instrumen_id, kode)
);

CREATE INDEX IF NOT EXISTS idx_instrumen_360_dimensi_instrumen
  ON public.instrumen_360_dimensi(instrumen_id, urutan);

CREATE TABLE IF NOT EXISTS public.instrumen_360_butir (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrumen_id UUID NOT NULL REFERENCES public.instrumen_360(id) ON DELETE CASCADE,
  dimensi_id UUID NOT NULL REFERENCES public.instrumen_360_dimensi(id) ON DELETE CASCADE,
  kode TEXT NOT NULL,
  teks TEXT NOT NULL,
  kelompok_sasaran TEXT[] NOT NULL DEFAULT ARRAY['advisor','bawahan','peer','hcm','sekum','diri'],
  urutan INT NOT NULL DEFAULT 1,
  aktif BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT uq_instrumen_360_butir_kode UNIQUE (instrumen_id, kode),
  CONSTRAINT chk_instrumen_360_butir_kelompok CHECK (
    kelompok_sasaran <@ ARRAY['advisor','bawahan','peer','hcm','sekum','diri']::TEXT[]
  )
);

CREATE INDEX IF NOT EXISTS idx_instrumen_360_butir_dimensi
  ON public.instrumen_360_butir(dimensi_id, urutan);

CREATE TABLE IF NOT EXISTS public.instrumen_360_terbuka (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrumen_id UUID NOT NULL REFERENCES public.instrumen_360(id) ON DELETE CASCADE,
  kode TEXT NOT NULL,
  judul TEXT NOT NULL,
  placeholder TEXT NOT NULL DEFAULT '',
  wajib BOOLEAN NOT NULL DEFAULT false,
  urutan INT NOT NULL DEFAULT 1,
  aktif BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT uq_instrumen_360_terbuka_kode UNIQUE (instrumen_id, kode)
);

CREATE INDEX IF NOT EXISTS idx_instrumen_360_terbuka_instrumen
  ON public.instrumen_360_terbuka(instrumen_id, urutan);

CREATE TABLE IF NOT EXISTS public.penilai_tetap_360 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  email TEXT NOT NULL,
  jabatan TEXT,
  kelompok_default TEXT NOT NULL CHECK (kelompok_default IN ('hcm', 'sekum', 'advisor')),
  aktif BOOLEAN NOT NULL DEFAULT true,
  urutan INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_penilai_tetap_360_email UNIQUE (email),
  CONSTRAINT chk_penilai_tetap_360_email_lower CHECK (email = LOWER(BTRIM(email)))
);

CREATE TRIGGER trg_penilai_tetap_360_updated_at
  BEFORE UPDATE ON public.penilai_tetap_360
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_360();

-- ----------------------------------------------------------------------------
-- B. LAYER OPERASIONAL SIKLUS & SNAPSHOT
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.siklus_360 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  instrumen_id UUID REFERENCES public.instrumen_360(id) ON DELETE SET NULL,
  periode_mulai DATE NOT NULL,
  periode_akhir DATE NOT NULL,
  tautan_mulai DATE NOT NULL,
  tautan_akhir DATE NOT NULL,
  token_publik TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'rancangan' CHECK (status IN ('rancangan', 'berjalan', 'terkunci', 'selesai')),
  hasil_dibuka BOOLEAN NOT NULL DEFAULT false,
  bobot_kelompok_json JSONB NOT NULL,
  kebijakan_json JSONB NOT NULL,
  snapshot_instrumen_json JSONB,
  created_by UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_siklus_360_periode CHECK (periode_akhir >= periode_mulai),
  CONSTRAINT chk_siklus_360_tautan CHECK (
    tautan_akhir >= tautan_mulai
    AND tautan_mulai >= periode_mulai
    AND tautan_akhir <= periode_akhir
  )
);

CREATE INDEX IF NOT EXISTS idx_siklus_360_status ON public.siklus_360(status, created_at DESC);

CREATE TRIGGER trg_siklus_360_updated_at
  BEFORE UPDATE ON public.siklus_360
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_360();

CREATE TABLE IF NOT EXISTS public.siklus_360_peserta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siklus_id UUID NOT NULL REFERENCES public.siklus_360(id) ON DELETE CASCADE,
  profil_id UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  nama TEXT NOT NULL,
  email TEXT,
  jabatan TEXT,
  unit_id INT REFERENCES public.unit_kerja(id) ON DELETE SET NULL,
  unit_nama TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_siklus_360_peserta_siklus ON public.siklus_360_peserta(siklus_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_siklus_360_peserta_profil
  ON public.siklus_360_peserta(siklus_id, profil_id)
  WHERE profil_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_siklus_360_peserta_email
  ON public.siklus_360_peserta(siklus_id, LOWER(email))
  WHERE email IS NOT NULL AND BTRIM(email) <> '';

CREATE TABLE IF NOT EXISTS public.siklus_360_penilai (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siklus_id UUID NOT NULL REFERENCES public.siklus_360(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  nama TEXT NOT NULL,
  profil_id UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  unit_nama TEXT,
  terakhir_masuk_pada TIMESTAMPTZ,
  terakhir_diingatkan_pada TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_siklus_360_penilai_email UNIQUE (siklus_id, email),
  CONSTRAINT chk_siklus_360_penilai_email_lower CHECK (email = LOWER(BTRIM(email)))
);

CREATE INDEX IF NOT EXISTS idx_siklus_360_penilai_siklus ON public.siklus_360_penilai(siklus_id);

CREATE TABLE IF NOT EXISTS public.siklus_360_penugasan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siklus_id UUID NOT NULL REFERENCES public.siklus_360(id) ON DELETE CASCADE,
  peserta_id UUID NOT NULL REFERENCES public.siklus_360_peserta(id) ON DELETE CASCADE,
  penilai_id UUID NOT NULL REFERENCES public.siklus_360_penilai(id) ON DELETE CASCADE,
  kelompok TEXT NOT NULL CHECK (kelompok IN ('advisor', 'bawahan', 'peer', 'hcm', 'sekum', 'diri')),
  status TEXT NOT NULL DEFAULT 'belum' CHECK (status IN ('belum', 'draf', 'terkirim')),
  jawaban_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  terbuka_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  butir_terisi INT NOT NULL DEFAULT 0,
  butir_wajib INT NOT NULL DEFAULT 0,
  dikirim_pada TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_siklus_360_penugasan_pasangan UNIQUE (peserta_id, penilai_id)
);

CREATE INDEX IF NOT EXISTS idx_siklus_360_penugasan_siklus ON public.siklus_360_penugasan(siklus_id, status);
CREATE INDEX IF NOT EXISTS idx_siklus_360_penugasan_penilai ON public.siklus_360_penugasan(penilai_id);
CREATE INDEX IF NOT EXISTS idx_siklus_360_penugasan_peserta ON public.siklus_360_penugasan(peserta_id);

CREATE TRIGGER trg_siklus_360_penugasan_updated_at
  BEFORE UPDATE ON public.siklus_360_penugasan
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_360();

-- ----------------------------------------------------------------------------
-- C. LAYER KEAMANAN & AUDIT
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.otp_360 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siklus_id UUID NOT NULL REFERENCES public.siklus_360(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  kode_hash TEXT NOT NULL,
  percobaan INT NOT NULL DEFAULT 0,
  kedaluwarsa_pada TIMESTAMPTZ NOT NULL,
  terpakai_pada TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_360_lookup
  ON public.otp_360(siklus_id, email, created_at DESC);

CREATE TABLE IF NOT EXISTS public.audit_360 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siklus_id UUID NOT NULL REFERENCES public.siklus_360(id) ON DELETE CASCADE,
  penugasan_id UUID REFERENCES public.siklus_360_penugasan(id) ON DELETE SET NULL,
  aktor_id UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  aksi TEXT NOT NULL CHECK (
    aksi IN (
      'deploy',
      'tarik_deploy',
      'buka_kunci',
      'ubah_penugasan',
      'buka_hasil',
      'kunci_hasil',
      'cetak_rinci_penilai',
      'kirim_reminder'
    )
  ),
  alasan TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_360_siklus
  ON public.audit_360(siklus_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- D. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.instrumen_360 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instrumen_360_dimensi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instrumen_360_butir ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instrumen_360_terbuka ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.penilai_tetap_360 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.siklus_360 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.siklus_360_peserta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.siklus_360_penilai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.siklus_360_penugasan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_360 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_360 ENABLE ROW LEVEL SECURITY;

-- Kebijakan akses khusus Super Admin & HCM (menggunakan public.cek_pengguna_berhak())
-- Catatan: otp_360 sengaja tidak diberi policy untuk authenticated/anon (hanya service_role).

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'instrumen_360',
    'instrumen_360_dimensi',
    'instrumen_360_butir',
    'instrumen_360_terbuka',
    'penilai_tetap_360',
    'siklus_360',
    'siklus_360_peserta',
    'siklus_360_penilai',
    'siklus_360_penugasan',
    'audit_360'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "admin_hcm_kelola_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "admin_hcm_kelola_%s" ON public.%I FOR ALL TO authenticated USING (public.cek_pengguna_berhak()) WITH CHECK (public.cek_pengguna_berhak());',
      tbl,
      tbl
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- E. FUNGSI RPC ATOMIK
-- ----------------------------------------------------------------------------

-- 1. Deploy Siklus + Kunci Snapshot Instrumen + Hitung butir_wajib + Catat Audit
CREATE OR REPLACE FUNCTION public.rpc_deploy_siklus_360(
  p_siklus_id UUID,
  p_aktor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_siklus public.siklus_360%ROWTYPE;
  v_instrumen public.instrumen_360%ROWTYPE;
  v_snapshot JSONB;
  v_dimensi_json JSONB;
  v_terbuka_json JSONB;
  v_jml_peserta INT;
  v_jml_penugasan INT;
  v_jml_butir INT;
BEGIN
  SELECT * INTO v_siklus FROM public.siklus_360 WHERE id = p_siklus_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Siklus 360 tidak ditemukan';
  END IF;

  IF v_siklus.status <> 'rancangan' THEN
    RAISE EXCEPTION 'Hanya siklus berstatus rancangan yang dapat di-deploy (status saat ini: %)', v_siklus.status;
  END IF;

  IF v_siklus.instrumen_id IS NULL THEN
    RAISE EXCEPTION 'Template instrumen belum dipilih untuk siklus ini';
  END IF;

  SELECT * INTO v_instrumen FROM public.instrumen_360 WHERE id = v_siklus.instrumen_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template instrumen tidak ditemukan';
  END IF;

  SELECT COUNT(*) INTO v_jml_peserta FROM public.siklus_360_peserta WHERE siklus_id = p_siklus_id;
  IF v_jml_peserta = 0 THEN
    RAISE EXCEPTION 'Siklus harus memiliki minimal 1 peserta sebelum di-deploy';
  END IF;

  SELECT COUNT(*) INTO v_jml_penugasan FROM public.siklus_360_penugasan WHERE siklus_id = p_siklus_id;
  IF v_jml_penugasan = 0 THEN
    RAISE EXCEPTION 'Siklus harus memiliki minimal 1 penugasan penilai sebelum di-deploy';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'kode', d.kode,
        'nama', d.nama,
        'prolog', d.prolog,
        'urutan', d.urutan,
        'butir', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'id', b.id,
              'kode', b.kode,
              'teks', b.teks,
              'kelompok_sasaran', to_jsonb(b.kelompok_sasaran),
              'urutan', b.urutan
            )
            ORDER BY b.urutan ASC, b.kode ASC
          )
          FROM public.instrumen_360_butir b
          WHERE b.dimensi_id = d.id AND b.aktif = true
        ), '[]'::jsonb)
      )
      ORDER BY d.urutan ASC, d.kode ASC
    ),
    '[]'::jsonb
  )
  INTO v_dimensi_json
  FROM public.instrumen_360_dimensi d
  WHERE d.instrumen_id = v_instrumen.id AND d.aktif = true;

  SELECT COUNT(*) INTO v_jml_butir
  FROM public.instrumen_360_butir b
  JOIN public.instrumen_360_dimensi d ON d.id = b.dimensi_id
  WHERE b.instrumen_id = v_instrumen.id AND b.aktif = true AND d.aktif = true;

  IF v_jml_butir = 0 THEN
    RAISE EXCEPTION 'Instrumen belum memiliki butir pertanyaan aktif';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'kode', t.kode,
        'judul', t.judul,
        'placeholder', t.placeholder,
        'wajib', t.wajib,
        'urutan', t.urutan
      )
      ORDER BY t.urutan ASC, t.kode ASC
    ),
    '[]'::jsonb
  )
  INTO v_terbuka_json
  FROM public.instrumen_360_terbuka t
  WHERE t.instrumen_id = v_instrumen.id AND t.aktif = true;

  v_snapshot := jsonb_build_object(
    'instrumen_id', v_instrumen.id,
    'nama', v_instrumen.nama,
    'skala_min', v_instrumen.skala_min,
    'skala_max', v_instrumen.skala_max,
    'jangkar', v_instrumen.jangkar_json,
    'dimensi', v_dimensi_json,
    'terbuka', v_terbuka_json,
    'dibuat_pada', NOW()
  );

  -- Kunci snapshot & ubah status ke berjalan
  UPDATE public.siklus_360
  SET
    snapshot_instrumen_json = v_snapshot,
    status = 'berjalan',
    updated_at = NOW()
  WHERE id = p_siklus_id;

  -- Hitung butir_wajib per penugasan sesuai kelompok pada snapshot
  UPDATE public.siklus_360_penugasan p
  SET butir_wajib = COALESCE((
    SELECT COUNT(*)
    FROM jsonb_array_elements(v_dimensi_json) AS dim
    CROSS JOIN LATERAL jsonb_array_elements(dim->'butir') AS btr
    WHERE (btr->'kelompok_sasaran') ? p.kelompok
  ), 0)
  WHERE p.siklus_id = p_siklus_id;

  INSERT INTO public.audit_360 (siklus_id, aktor_id, aksi, metadata_json)
  VALUES (
    p_siklus_id,
    p_aktor_id,
    'deploy',
    jsonb_build_object(
      'instrumen_id', v_instrumen.id,
      'instrumen_nama', v_instrumen.nama,
      'jumlah_peserta', v_jml_peserta,
      'jumlah_penugasan', v_jml_penugasan,
      'jumlah_butir', v_jml_butir
    )
  );

  RETURN jsonb_build_object(
    'berhasil', true,
    'jumlah_peserta', v_jml_peserta,
    'jumlah_penugasan', v_jml_penugasan,
    'jumlah_butir', v_jml_butir
  );
END;
$$;

-- 2. Simpan Penugasan Massal Secara Atomik (tanpa menghapus/menimpa yang sudah terkirim)
CREATE OR REPLACE FUNCTION public.rpc_simpan_penugasan_360(
  p_siklus_id UUID,
  p_penugasan_json JSONB,
  p_aktor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_siklus public.siklus_360%ROWTYPE;
  v_dimensi_json JSONB;
  v_item JSONB;
  v_peserta_id UUID;
  v_penilai_id UUID;
  v_kelompok TEXT;
  v_butir_wajib INT;
  v_ditambah INT := 0;
  v_diperbarui INT := 0;
  v_dihapus INT := 0;
BEGIN
  SELECT * INTO v_siklus FROM public.siklus_360 WHERE id = p_siklus_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Siklus 360 tidak ditemukan';
  END IF;

  IF v_siklus.status IN ('terkunci', 'selesai') THEN
    RAISE EXCEPTION 'Penugasan tidak dapat diubah pada siklus berstatus %', v_siklus.status;
  END IF;

  v_dimensi_json := COALESCE(v_siklus.snapshot_instrumen_json->'dimensi', '[]'::jsonb);

  -- Hapus penugasan lama yang belum terkirim dan tidak ada di daftar baru
  WITH daftar_baru AS (
    SELECT
      (el->>'peserta_id')::UUID AS peserta_id,
      (el->>'penilai_id')::UUID AS penilai_id
    FROM jsonb_array_elements(COALESCE(p_penugasan_json, '[]'::jsonb)) AS el
  ),
  deleted AS (
    DELETE FROM public.siklus_360_penugasan p
    WHERE p.siklus_id = p_siklus_id
      AND p.status <> 'terkirim'
      AND NOT EXISTS (
        SELECT 1 FROM daftar_baru d
        WHERE d.peserta_id = p.peserta_id AND d.penilai_id = p.penilai_id
      )
    RETURNING id
  )
  SELECT COUNT(*) INTO v_dihapus FROM deleted;

  -- Upsert setiap pasangan baru
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_penugasan_json, '[]'::jsonb))
  LOOP
    v_peserta_id := (v_item->>'peserta_id')::UUID;
    v_penilai_id := (v_item->>'penilai_id')::UUID;
    v_kelompok := v_item->>'kelompok';

    IF v_kelompok NOT IN ('advisor', 'bawahan', 'peer', 'hcm', 'sekum', 'diri') THEN
      RAISE EXCEPTION 'Kelompok penilai tidak valid: %', v_kelompok;
    END IF;

    IF v_siklus.snapshot_instrumen_json IS NOT NULL THEN
      SELECT COUNT(*) INTO v_butir_wajib
      FROM jsonb_array_elements(v_dimensi_json) AS dim
      CROSS JOIN LATERAL jsonb_array_elements(dim->'butir') AS btr
      WHERE (btr->'kelompok_sasaran') ? v_kelompok;
    ELSE
      SELECT COUNT(*) INTO v_butir_wajib
      FROM public.instrumen_360_butir b
      JOIN public.instrumen_360_dimensi d ON d.id = b.dimensi_id
      WHERE b.instrumen_id = v_siklus.instrumen_id
        AND b.aktif = true
        AND d.aktif = true
        AND v_kelompok = ANY(b.kelompok_sasaran);
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.siklus_360_penugasan
      WHERE peserta_id = v_peserta_id AND penilai_id = v_penilai_id
    ) THEN
      UPDATE public.siklus_360_penugasan
      SET
        kelompok = v_kelompok,
        butir_wajib = v_butir_wajib,
        updated_at = NOW()
      WHERE peserta_id = v_peserta_id
        AND penilai_id = v_penilai_id
        AND status <> 'terkirim'
        AND kelompok IS DISTINCT FROM v_kelompok;
      IF FOUND THEN
        v_diperbarui := v_diperbarui + 1;
      END IF;
    ELSE
      INSERT INTO public.siklus_360_penugasan (
        siklus_id, peserta_id, penilai_id, kelompok, butir_wajib
      )
      VALUES (
        p_siklus_id, v_peserta_id, v_penilai_id, v_kelompok, v_butir_wajib
      );
      v_ditambah := v_ditambah + 1;
    END IF;
  END LOOP;

  IF v_siklus.status = 'berjalan' AND (v_ditambah > 0 OR v_diperbarui > 0 OR v_dihapus > 0) THEN
    INSERT INTO public.audit_360 (siklus_id, aktor_id, aksi, metadata_json)
    VALUES (
      p_siklus_id,
      p_aktor_id,
      'ubah_penugasan',
      jsonb_build_object(
        'ditambah', v_ditambah,
        'diperbarui', v_diperbarui,
        'dihapus', v_dihapus
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'ditambah', v_ditambah,
    'diperbarui', v_diperbarui,
    'dihapus', v_dihapus
  );
END;
$$;

-- 3. Buka Kunci Penugasan Terkirim + Catat Audit Wajib
CREATE OR REPLACE FUNCTION public.rpc_buka_kunci_penugasan_360(
  p_penugasan_id UUID,
  p_aktor_id UUID,
  p_alasan TEXT,
  p_kosongkan_jawaban BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_penugasan public.siklus_360_penugasan%ROWTYPE;
BEGIN
  IF p_alasan IS NULL OR BTRIM(p_alasan) = '' THEN
    RAISE EXCEPTION 'Alasan buka kunci wajib diisi';
  END IF;

  SELECT * INTO v_penugasan
  FROM public.siklus_360_penugasan
  WHERE id = p_penugasan_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Penugasan tidak ditemukan';
  END IF;

  IF v_penugasan.status <> 'terkirim' THEN
    RAISE EXCEPTION 'Penugasan ini belum berstatus terkirim';
  END IF;

  IF p_kosongkan_jawaban THEN
    UPDATE public.siklus_360_penugasan
    SET
      status = 'belum',
      jawaban_json = '{}'::jsonb,
      terbuka_json = '{}'::jsonb,
      butir_terisi = 0,
      dikirim_pada = NULL,
      updated_at = NOW()
    WHERE id = p_penugasan_id;
  ELSE
    UPDATE public.siklus_360_penugasan
    SET
      status = 'draf',
      dikirim_pada = NULL,
      updated_at = NOW()
    WHERE id = p_penugasan_id;
  END IF;

  INSERT INTO public.audit_360 (
    siklus_id, penugasan_id, aktor_id, aksi, alasan, metadata_json
  )
  VALUES (
    v_penugasan.siklus_id,
    p_penugasan_id,
    p_aktor_id,
    'buka_kunci',
    BTRIM(p_alasan),
    jsonb_build_object(
      'kosongkan_jawaban', p_kosongkan_jawaban,
      'kelompok', v_penugasan.kelompok,
      'dikirim_sebelumnya', v_penugasan.dikirim_pada
    )
  );

  RETURN jsonb_build_object('berhasil', true);
END;
$$;

-- ----------------------------------------------------------------------------
-- F. SEED INSTRUMEN STANDAR YHC 2026 (IDEMPOTEN)
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  v_inst_id UUID;
  v_d1 UUID;
  v_d2 UUID;
  v_d3 UUID;
  v_d4 UUID;
  v_d5 UUID;
  v_d6 UUID;
  v_d7 UUID;
  v_d8 UUID;
BEGIN
  SELECT id INTO v_inst_id
  FROM public.instrumen_360
  WHERE nama = 'Instrumen Kepemimpinan YHC 2026'
  LIMIT 1;

  IF v_inst_id IS NOT NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.instrumen_360 (
    nama,
    deskripsi,
    skala_min,
    skala_max,
    jangkar_json,
    aktif
  )
  VALUES (
    'Instrumen Kepemimpinan YHC 2026',
    'Instrumen penilaian umpan balik 360° standar Yayasan Hasnur Centre yang mengukur kepemimpinan strategis, kolaborasi, eksekusi, pengembangan tim, dan integritas nilai organisasi.',
    1,
    6,
    '[
      {"nilai": 1, "label": "Jauh di bawah harapan", "deskripsi": "Perilaku ini hampir tidak pernah terlihat atau justru sering menghambat kinerja tim."},
      {"nilai": 2, "label": "Di bawah harapan", "deskripsi": "Perilaku ini jarang muncul dan masih memerlukan perbaikan mendasar secara konsisten."},
      {"nilai": 3, "label": "Sebagian memenuhi", "deskripsi": "Perilaku ini muncul pada situasi tertentu, tetapi belum konsisten di kondisi menantang."},
      {"nilai": 4, "label": "Memenuhi harapan", "deskripsi": "Perilaku ini ditunjukkan secara konsisten sesuai standar peran dan tanggung jawabnya."},
      {"nilai": 5, "label": "Melampaui harapan", "deskripsi": "Perilaku ini sangat kuat, proaktif, dan memberi dampak positif yang terasa bagi tim."},
      {"nilai": 6, "label": "Jauh melampaui harapan", "deskripsi": "Menjadi teladan utama lintas unit dan secara nyata mengangkat standar organisasi."}
    ]'::jsonb,
    true
  )
  RETURNING id INTO v_inst_id;

  -- Dimensi 1..8
  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D1', 'Arah Strategis & Kejelasan Tujuan',
    'Bagian ini mengamati seberapa jelas yang bersangkutan menerjemahkan visi lembaga menjadi sasaran kerja yang terukur.', 1
  ) RETURNING id INTO v_d1;

  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D2', 'Eksekusi & Akuntabilitas Hasil',
    'Bagian ini mengamati kedisiplinan dalam menuntaskan rencana kerja, menjaga kualitas, dan bertanggung jawab atas hasil.', 2
  ) RETURNING id INTO v_d2;

  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D3', 'Komunikasi & Keterbukaan',
    'Bagian ini mengamati efektivitas komunikasi dua arah, kejelasan penyampaian informasi, dan keterbukaan menerima masukan.', 3
  ) RETURNING id INTO v_d3;

  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D4', 'Kolaborasi & Sinergi Lintas Unit',
    'Bagian ini mengamati kemampuan bekerja sama lintas fungsi dan mengutamakan kepentingan bersama yayasan.', 4
  ) RETURNING id INTO v_d4;

  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D5', 'Pengembangan Tim & Pemberdayaan',
    'Bagian ini mengamati kepedulian dalam membimbing, memberi umpan balik membangun, dan menumbuhkan kemandirian tim.', 5
  ) RETURNING id INTO v_d5;

  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D6', 'Pengambilan Keputusan & Pemecahan Masalah',
    'Bagian ini mengamati ketajaman analisis, keberanian mengambil keputusan tepat waktu, dan kemampuan mengatasi hambatan.', 6
  ) RETURNING id INTO v_d6;

  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D7', 'Adaptabilitas & Perbaikan Berkelanjutan',
    'Bagian ini mengamati keterbukaan terhadap perubahan, pembelajaran baru, dan inisiatif perbaikan proses kerja.', 7
  ) RETURNING id INTO v_d7;

  INSERT INTO public.instrumen_360_dimensi (instrumen_id, kode, nama, prolog, urutan)
  VALUES (
    v_inst_id, 'D8', 'Integritas & Keteladanan Nilai YHC',
    'Bagian ini mengamati konsistensi antara ucapan dan tindakan, etika profesional, serta keteladanan budaya organisasi.', 8
  ) RETURNING id INTO v_d8;

  -- Butir Pertanyaan per Dimensi
  INSERT INTO public.instrumen_360_butir (instrumen_id, dimensi_id, kode, teks, kelompok_sasaran, urutan) VALUES
    -- D1
    (v_inst_id, v_d1, 'D1.1', 'menyampaikan arah kerja dan prioritas unit secara jelas serta terukur', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 1),
    (v_inst_id, v_d1, 'D1.2', 'menyelaraskan program kerja unitnya dengan tujuan strategis Yayasan Hasnur Centre', ARRAY['advisor','peer','hcm','sekum','diri'], 2),
    (v_inst_id, v_d1, 'D1.3', 'membantu anggota tim memahami bagaimana tugas harian mereka berdampak pada target bersama', ARRAY['advisor','bawahan','diri'], 3),

    -- D2
    (v_inst_id, v_d2, 'D2.1', 'menepati komitmen kerja dan tenggat waktu yang telah disepakati bersama', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 1),
    (v_inst_id, v_d2, 'D2.2', 'memantau progres program secara teratur dan segera bertindak saat terjadi deviasi', ARRAY['advisor','bawahan','hcm','sekum','diri'], 2),
    (v_inst_id, v_d2, 'D2.3', 'mengambil tanggung jawab penuh atas hasil kerja unit tanpa menyalahkan pihak lain', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 3),

    -- D3
    (v_inst_id, v_d3, 'D3.1', 'menyampaikan informasi penting secara tepat waktu, lugas, dan mudah dipahami', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 1),
    (v_inst_id, v_d3, 'D3.2', 'mendengarkan pendapat dan masukan dari berbagai pihak dengan sikap terbuka tanpa defensif', ARRAY['advisor','bawahan','peer','hcm','diri'], 2),
    (v_inst_id, v_d3, 'D3.3', 'menciptakan ruang diskusi yang aman sehingga tim berani menyampaikan kendala sebenarnya', ARRAY['bawahan','hcm','diri'], 3),

    -- D4
    (v_inst_id, v_d4, 'D4.1', 'membangun kerja sama yang konstruktif dengan unit kerja lain untuk menyelesaikan agenda bersama', ARRAY['advisor','peer','hcm','sekum','diri'], 1),
    (v_inst_id, v_d4, 'D4.2', 'bersedia berbagi informasi dan sumber daya demi keberhasilan lintas unit', ARRAY['advisor','peer','hcm','sekum','diri'], 2),
    (v_inst_id, v_d4, 'D4.3', 'menyelesaikan perbedaan pendapat antar rekan kerja secara profesional dan berorientasi solusi', ARRAY['advisor','bawahan','peer','hcm','diri'], 3),

    -- D5
    (v_inst_id, v_d5, 'D5.1', 'memberikan umpan balik kinerja yang spesifik, objektif, dan membangun kepada anggota tim', ARRAY['advisor','bawahan','hcm','diri'], 1),
    (v_inst_id, v_d5, 'D5.2', 'mendelegasikan tugas dengan kepercayaan yang proporsional tanpa micromanaging', ARRAY['advisor','bawahan','diri'], 2),
    (v_inst_id, v_d5, 'D5.3', 'mendorong pengembangan kompetensi dan karir anggota tim secara berkelanjutan', ARRAY['advisor','bawahan','hcm','diri'], 3),

    -- D6
    (v_inst_id, v_d6, 'D6.1', 'menganalisis akar masalah secara objektif berbasis data sebelum mengambil keputusan', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 1),
    (v_inst_id, v_d6, 'D6.2', 'berani mengambil keputusan tepat waktu bahkan dalam situasi yang penuh ketidakpastian', ARRAY['advisor','bawahan','peer','sekum','diri'], 2),
    (v_inst_id, v_d6, 'D6.3', 'mempertimbangkan dampak jangka panjang dan risiko organisasi dalam setiap keputusan strategis', ARRAY['advisor','hcm','sekum','diri'], 3),

    -- D7
    (v_inst_id, v_d7, 'D7.1', 'menunjukkan keterbukaan terhadap ide baru dan cara kerja yang lebih efisien', ARRAY['advisor','bawahan','peer','hcm','diri'], 1),
    (v_inst_id, v_d7, 'D7.2', 'tetap tenang dan solutif ketika menghadapi perubahan prioritas atau tekanan mendadak', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 2),
    (v_inst_id, v_d7, 'D7.3', 'menginisiasi perbaikan proses kerja yang nyata berdampak pada kualitas layanan unit', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 3),

    -- D8
    (v_inst_id, v_d8, 'D8.1', 'menunjukkan konsistensi antara ucapan, komitmen, dan tindakan sehari-hari', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 1),
    (v_inst_id, v_d8, 'D8.2', 'menjaga etika kerja, kerahasiaan informasi, dan kepatuhan terhadap tata kelola lembaga', ARRAY['advisor','bawahan','peer','hcm','sekum','diri'], 2),
    (v_inst_id, v_d8, 'D8.3', 'menghormati setiap individu di tempat kerja tanpa membeda-bedakan posisi atau latar belakang', ARRAY['advisor','bawahan','peer','hcm','diri'], 3);

  -- Pertanyaan Terbuka (Esai)
  INSERT INTO public.instrumen_360_terbuka (instrumen_id, kode, judul, placeholder, wajib, urutan) VALUES
    (
      v_inst_id, 'T1', 'Kekuatan Utama',
      'Tuliskan 1–2 kekuatan utama yang paling menonjol dan perlu terus dipertahankan oleh yang bersangkutan...',
      true, 1
    ),
    (
      v_inst_id, 'T2', 'Area Pengembangan',
      'Tuliskan 1–2 perilaku atau kebiasaan spesifik yang jika ditingkatkan akan memberi dampak besar bagi kinerja tim...',
      true, 2
    ),
    (
      v_inst_id, 'T3', 'Konteks Tambahan (Opsional)',
      'Tambahkan konteks situasi, proyek, atau catatan lain yang membantu tim HC memahami umpan balik Anda...',
      false, 3
    );
END $$;

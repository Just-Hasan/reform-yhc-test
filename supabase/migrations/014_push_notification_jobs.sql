-- =====================================================
-- Migrasi 014: Tabel Push Notification Jobs
-- Queue untuk push notification langsung saat pekerjaan dibuat
-- =====================================================

-- Tabel queue untuk push notification langsung
CREATE TABLE IF NOT EXISTS push_notification_jobs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    pekerjaan_id INTEGER REFERENCES pekerjaan(id) ON DELETE CASCADE,
    pembuat_id UUID REFERENCES profil(id) ON DELETE SET NULL,
    judul TEXT NOT NULL,
    jenis_pekerjaan TEXT NOT NULL CHECK (jenis_pekerjaan IN ('proyek', 'kolaborasi')),
    url TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    attempts INTEGER DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

-- RLS: hanya service role yang bisa access (internal table untuk edge function)
ALTER TABLE push_notification_jobs ENABLE ROW LEVEL SECURITY;

-- Policy: service_role only (bypass RLS) - untuk edge function
CREATE POLICY push_notification_jobs_service_role ON push_notification_jobs
    FOR ALL TO service_role USING (true);

-- Index untuk query cepat job yang pending
CREATE INDEX IF NOT EXISTS idx_push_notification_jobs_status_created
    ON push_notification_jobs (created_at)
    WHERE status = 'pending';

-- Index untuk foreign key
CREATE INDEX IF NOT EXISTS idx_push_notification_jobs_pekerjaan_id
    ON push_notification_jobs (pekerjaan_id);

CREATE INDEX IF NOT EXISTS idx_push_notification_jobs_pembuat_id
    ON push_notification_jobs (pembuat_id);

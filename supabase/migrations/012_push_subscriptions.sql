-- =====================================================
-- Migrasi 012: Tabel Push Subscriptions
-- =====================================================

-- Tabel untuk menyimpan push subscription user
CREATE TABLE IF NOT EXISTS push_subscriptions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES profil(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL,
    keys JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, endpoint)
);

-- Enable RLS
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Policy: User hanya bisa melihat subscription miliknya sendiri
CREATE POLICY push_subscriptions_select ON push_subscriptions
    FOR SELECT
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- Policy: User hanya bisa insert subscription miliknya sendiri
CREATE POLICY push_subscriptions_insert ON push_subscriptions
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

-- Policy: User hanya bisa delete subscription miliknya sendiri
CREATE POLICY push_subscriptions_delete ON push_subscriptions
    FOR DELETE
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- Tabel untuk notifikasi scheduled (deadline reminders)
CREATE TABLE IF NOT EXISTS scheduled_notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    pekerjaan_id INTEGER REFERENCES pekerjaan(id) ON DELETE CASCADE,
    user_id UUID REFERENCES profil(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('deadline_reminder', 'new_job', 'job_update')),
    title TEXT NOT NULL,
    body TEXT,
    scheduled_for TIMESTAMPTZ NOT NULL,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'
);

-- Enable RLS
ALTER TABLE scheduled_notifications ENABLE ROW LEVEL SECURITY;

-- Policy: User hanya bisa melihat notifikasi miliknya sendiri
CREATE POLICY scheduled_notifications_select ON scheduled_notifications
    FOR SELECT
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- Policy: User hanya bisa insert notifikasi untuk dirinya sendiri
CREATE POLICY scheduled_notifications_insert ON scheduled_notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

-- Policy: User hanya bisa delete notifikasi miliknya sendiri
CREATE POLICY scheduled_notifications_delete ON scheduled_notifications
    FOR DELETE
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- Index untuk query deadline reminders
CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_scheduled_for
    ON scheduled_notifications (scheduled_for)
    WHERE sent_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_pekerjaan_id
    ON scheduled_notifications (pekerjaan_id);

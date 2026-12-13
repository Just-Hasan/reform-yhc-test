-- Hapus baris duplikat per endpoint, simpan hanya yang paling baru
DELETE FROM push_subscriptions
WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (
      PARTITION BY endpoint ORDER BY created_at DESC
    ) AS rn
    FROM push_subscriptions
  ) ranked
  WHERE rn > 1
);

ALTER TABLE push_subscriptions
  DROP CONSTRAINT IF EXISTS push_subscriptions_user_id_endpoint_key;

ALTER TABLE push_subscriptions
  ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);
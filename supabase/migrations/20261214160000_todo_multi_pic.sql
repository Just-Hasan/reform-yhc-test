-- ============================================================================
-- Migrasi: Dukungan Multi-PIC pada To-Do List (public.follow_up)
-- ============================================================================

ALTER TABLE public.follow_up
  ADD COLUMN IF NOT EXISTS pic_ids UUID[] NOT NULL DEFAULT '{}';

-- Backfill data lama dari pic_id tunggal ke pic_ids
UPDATE public.follow_up
SET pic_ids = ARRAY[pic_id]
WHERE pic_id IS NOT NULL AND cardinality(pic_ids) = 0;

CREATE INDEX IF NOT EXISTS idx_follow_up_pic_ids
  ON public.follow_up USING GIN (pic_ids);

-- Per-asset campaign labels for the channels that had no measurable label (2026-12-29).
--
-- Pairs with lib/analytics-campaigns.ts: every tag set added there needs one row here, otherwise
-- the visit keeps its source but loses its campaign_key. Rows are explicit and bounded - no free
-- text is stored, and an unknown utm_content is still rejected by the application before it ever
-- reaches the collector.
--
-- NOT APPLIED. This migration is production-bound and waits for Matan's approval.

begin;

insert into carvio_telemetry.advanced_campaign_labels (campaign_key, tagged_source, tagged_medium, tagged_campaign, tagged_content) values
  (13, 'youtube',   'organic_social', 'carvio_p0', 'short_01'),
  (14, 'youtube',   'organic_social', 'carvio_p0', 'short_02'),
  (15, 'youtube',   'organic_social', 'carvio_p0', 'short_03'),
  (16, 'youtube',   'organic_social', 'carvio_p0', 'short_04'),
  (17, 'youtube',   'organic_social', 'carvio_p0', 'short_05'),
  (18, 'youtube',   'organic_social', 'carvio_p0', 'video_01'),
  (19, 'youtube',   'organic_social', 'carvio_p0', 'video_02'),
  (20, 'youtube',   'organic_social', 'carvio_p0', 'video_03'),
  (21, 'instagram', 'organic_social', 'carvio_p0', 'reel_01'),
  (22, 'instagram', 'organic_social', 'carvio_p0', 'reel_02'),
  (23, 'instagram', 'organic_social', 'carvio_p0', 'reel_03'),
  (24, 'instagram', 'organic_social', 'carvio_p0', 'post_01'),
  (25, 'instagram', 'organic_social', 'carvio_p0', 'post_02'),
  (26, 'instagram', 'organic_social', 'carvio_p0', 'post_03'),
  (27, 'email',     'email',          'carvio_p0', 'outreach_01'),
  (28, 'email',     'email',          'carvio_p0', 'outreach_02'),
  (29, 'email',     'email',          'carvio_p0', 'outreach_03'),
  (30, 'community', 'referral',       'carvio_p0', 'hr_01'),
  (31, 'community', 'referral',       'carvio_p0', 'hr_02'),
  (32, 'community', 'referral',       'carvio_p0', 'hr_03')
on conflict (campaign_key) do nothing;

commit;

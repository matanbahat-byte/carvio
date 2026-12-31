-- P0.4 follow-up: one utm_content value per LinkedIn comment.
--
-- Today every LinkedIn comment shares the single allowed tuple
-- linkedin/organic_social/carvio_p0/comment, so no comment can be told from another: a search, a
-- job open, a save or a signup cannot be credited to the comment that produced it.
--
-- This adds comment_01 .. comment_20 as their own allowed tuples, in both places that must agree:
-- the app allowlist (lib/analytics-campaigns.ts) and this table, which the collector matches the
-- tag against. The plain `comment` tuple is kept, so links already published keep working.
--
-- How to use it: the next comment published takes the next number. Keep the mapping from number to
-- comment in the launch doc. The tag still has to match a row exactly, so no free text and no
-- unbounded value can reach the database, and an unknown value is rejected the same way it is
-- today rather than silently creating a label.

begin;

insert into carvio_telemetry.advanced_campaign_labels(campaign_key, tagged_source, tagged_medium, tagged_campaign, tagged_content) values
  (33, 'linkedin', 'organic_social', 'carvio_p0', 'comment_01'),
  (34, 'linkedin', 'organic_social', 'carvio_p0', 'comment_02'),
  (35, 'linkedin', 'organic_social', 'carvio_p0', 'comment_03'),
  (36, 'linkedin', 'organic_social', 'carvio_p0', 'comment_04'),
  (37, 'linkedin', 'organic_social', 'carvio_p0', 'comment_05'),
  (38, 'linkedin', 'organic_social', 'carvio_p0', 'comment_06'),
  (39, 'linkedin', 'organic_social', 'carvio_p0', 'comment_07'),
  (40, 'linkedin', 'organic_social', 'carvio_p0', 'comment_08'),
  (41, 'linkedin', 'organic_social', 'carvio_p0', 'comment_09'),
  (42, 'linkedin', 'organic_social', 'carvio_p0', 'comment_10'),
  (43, 'linkedin', 'organic_social', 'carvio_p0', 'comment_11'),
  (44, 'linkedin', 'organic_social', 'carvio_p0', 'comment_12'),
  (45, 'linkedin', 'organic_social', 'carvio_p0', 'comment_13'),
  (46, 'linkedin', 'organic_social', 'carvio_p0', 'comment_14'),
  (47, 'linkedin', 'organic_social', 'carvio_p0', 'comment_15'),
  (48, 'linkedin', 'organic_social', 'carvio_p0', 'comment_16'),
  (49, 'linkedin', 'organic_social', 'carvio_p0', 'comment_17'),
  (50, 'linkedin', 'organic_social', 'carvio_p0', 'comment_18'),
  (51, 'linkedin', 'organic_social', 'carvio_p0', 'comment_19'),
  (52, 'linkedin', 'organic_social', 'carvio_p0', 'comment_20'),
on conflict (campaign_key) do nothing;

commit;

# Board Review audio analytics

This adds an all-time-since-rollout Audio Companion card to Site Admin, separately from Board Review page visits and Journal Club podcasts. Browser playback of at least one whole second is required; file requests do not count. Minutes are elapsed playback time, adjusted for playback speed. Completion is at least 95% of unique timeline coverage within a session. Replaying audio can increase time without increasing coverage, and skipping does not count. Unique listeners use signed-in account IDs, with currently active site admins omitted from the report. No IPs, audio content, names, or emails are collected by this feature. It cannot backfill historical listening.

## Owner rollout

1. Review and apply only `20261215195511_add_board_review_audio_analytics.sql` to the website's Supabase project through the established targeted migration process. Do not use a blanket push of pending migrations.
2. Merge the feature PR through the normal release process. Before the migration, analytics degrades to “unavailable” while audio playback continues.
3. Test with a confirmed non-admin account: open the player without playing (no session); play for 16 seconds and pause (one session); seek to the end (no completion); check the chapter and overall aggregates in Site Admin. Use a separate admin account to check that admin test plays are excluded. Apply no synthetic fixtures to the production database.

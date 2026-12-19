Local watcher for SPVAV3. Open Skydive is not used.

Runs watch.ps1 for 8 hours. Logs to watch.log. Status snapshot is state.json.

Cockpit integration is not visually verified. Do not treat the current game files as a verified checkpoint.

To mark a stall-restart target, write job.json:
{"name":"cockpit","pid":1234}

The job must touch heartbeat.txt at least every 5 minutes. If the process dies or the heartbeat goes stale, the watcher kills it and restores Speed_Verse_Advance.html, cockpit_subaru_v18.html, and v3_glb_imposter.js from backups\20261218_181119_pre_cockpit.

Create an empty VERIFIED file only after a screenshot-verified checkpoint. The watcher then commits.

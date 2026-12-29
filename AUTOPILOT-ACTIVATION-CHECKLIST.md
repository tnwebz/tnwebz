# TNWebz SEO Autopilot — Owner Activation Checklist

Execute these steps in order when ready to activate live monitoring and dashboard synchronization:

1. **Create `.env.autopilot`** from `.env.autopilot.example` (keep `AUTOPILOT_ENABLED=false` until step 6).
2. **Add Optional External Credentials** (as available):
   - `GOOGLE_SERVICE_ACCOUNT_KEY_PATH` + `GSC_PROPERTY_URL` + `GA4_PROPERTY_ID`
   - `BING_WEBMASTER_API_KEY` and `INDEXNOW_KEY`
   - `PSI_API_KEY`
   - `AUTOPILOT_ADMIN_SECRET` (also set in hosting environment for `/api/admin/seo`)
3. **Verify Prerequisites & Dry Run:**
   - `npm run autopilot:setup`
   - `npm run autopilot:doctor`
   - `npm run autopilot:dry-run`
4. **Register Windows Task Scheduler (Current User):**
   - `powershell -ExecutionPolicy Bypass -File automation\scheduler\install-scheduler.ps1`
   - `powershell -ExecutionPolicy Bypass -File automation\scheduler\status-scheduler.ps1`
5. **Test Firestore Sync (if Service Account configured):**
   - `npm run autopilot:sync`
6. **Enable 72-Hour Scheduled Monitoring:**
   - Set `AUTOPILOT_ENABLED=true` in `.env.autopilot` and run `npm run autopilot:enable`.
   - Keep `AUTOPILOT_MODE=monitor` and `AUTOPILOT_AUTO_DEPLOY=false` until you have reviewed at least 2–3 scheduled cycles.

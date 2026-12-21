# Deployment

Create a staging Supabase project using the dashboard or the Terraform configuration in `infra`. Terraform creates a billed resource, so review the plan and billing before applying. Store state in an encrypted remote backend with locking. Supply the database password through a secret manager.

Link the CLI to the project and apply migrations using `npx supabase db push`. Do not run the local seed against hosted projects. Configure email, phone, Google and Apple auth in the provider dashboard. Add the deployed web callback, `gather://auth/callback`, the legacy `zikomo://auth/callback` and the desktop callback `http://127.0.0.1:48765/auth/callback` to the redirect allowlist. Configure CAPTCHA and SMTP or the selected auth delivery service.

Set the public Supabase URL and anon key when exporting the client. Set the canonical web URL for invitation links. Deploy the web export behind HTTPS using the container in `infra` or a static host with SPA fallback. Configure the EAS project ID and build credentials for mobile push and store builds.

Deploy the Edge Functions with `npx supabase functions deploy`. Set `WORKER_SECRET`, provider credentials and scanner settings in the function secret manager. Schedule a POST to `notification-worker` every minute with the `x-worker-secret` header. The worker schedules reminders and purges expired guest records. Set `RESEND_API_KEY` and `NOTIFICATION_FROM` for email, and Twilio credentials for optional SMS. Configure Expo push credentials for each platform.

The cover scanner receives image bytes and must return a JSON object with `clean: true` only after a successful scan. Configure `IMAGE_SCANNER_URL` and `IMAGE_SCANNER_TOKEN`. Uploads fail closed when scanning is unavailable.

Set the GitHub Actions variable PUBLIC_WEB_URL and secrets PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY. The health workflow checks the web /healthz response and the Supabase health RPC. A scheduled run warns and skips when configuration is missing. A manual run fails with a configuration error until these values are set. Configure Sentry and the analytics endpoint only if the deployment has approved the corresponding data processing. Verify the health checks and notification delivery in staging.

For bot protection, configure Turnstile in Supabase Auth and set `EXPO_PUBLIC_TURNSTILE_SITE_KEY` in the client build. Set `TURNSTILE_SECRET_KEY` for the challenge function. After verifying the web and native challenge flows in staging, enable the database gate with `update public.security_settings set challenges_enabled=true`. The hosted web URL must be reachable over HTTPS for native verification. Configure the Turnstile hostname allowlist for the deployed web and desktop verification origins.

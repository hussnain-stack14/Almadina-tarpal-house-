# Release and recovery runbook

This is an operator checklist. It does not provision infrastructure. Use a staging environment first.

## Release gates

1. Obtain explicit approval before changing credentials or sessions. Follow [incident response](SECURITY_AUDIT.md). Treat the former example credentials as compromised. Replace the database credentials, JWT secret and any matching administrator or reused passwords before network use. Revoke previous sessions, review database access and admin activity, and check repository history, build artifacts and shared copies. Keep prior exposed credentials invalid even during rollback.
2. Restrict production secrets to the server's secret manager. Never use public Next.js variables for database access, signing keys or administrator credentials. Exclude local databases, backups and environment files from artifacts. Build from reviewed sources and lockfiles. Do not package the workspace wholesale.
3. Use a dedicated MongoDB Atlas replica set and explicit application database. Restrict connectivity to the service network or approved egress IPs, require TLS and verified certificates, and use separate least-privilege identities for the app, backup and recovery. Keep recovery credentials off the application host. Require MFA on the management plane. Provision unique indexes before accepting writes. Confirm the database supports transactions and snapshot reads.
4. On a clean host with Node 24, run npm ci in backend and frontend. Run backend lint and tests against disposable replica sets. In frontend run npm run lint, npm run build:qa, npx playwright test -c playwright.audit.mjs, npx playwright test and npm run build. Keep test servers separate from the deployed application. The API uses JavaScript directly. No backend compilation is required.
5. Provision an authorized administrator through a controlled administrative procedure. Do not seed production or run local.mjs there. Verify a staffed account and a non-staff account in staging. The production seed guard is intentional.

## Configuration

| Setting | Where and purpose |
| --- | --- |
| NODE_ENV | Set to production for both services. |
| MONGODB_URI | Backend only. Authenticated Atlas URI including the intended database name. |
| JWT_SECRET | Backend only. Generate a unique, high-entropy signing key in secret storage. The application enforces a minimum of 32 characters. Rotation invalidates old tokens. |
| ORIGIN | Exact public HTTPS origin, without a trailing slash. Example https://shop.example.org |
| PORT | Internal backend port, default 4000. |
| TRUST_LOCAL_PROXY | Leave false unless a single, trusted, same-host reverse proxy replaces forwarding headers. Set true only for that loopback topology. |
| API_ORIGIN | Frontend build setting for the internal API rewrite. Default http://127.0.0.1:4000 for co-located services. |
| ADMIN_EMAIL and ADMIN_PASSWORD | Development seed only. Leave unset in production. |
| BACKUP_URI, BACKUP_DIR, BACKUP_KEY | Backup worker only. Read-only source with explicit database, private archive directory and separate 32-byte random key encoded as 64 hexadecimal characters. |
| RECOVERY_URI | Recovery worker only. Restricted isolated cluster with permission to create a disposable database. |

## Hardened staging services

1. Use a separate restricted Linux staging host with Node 24 at /usr/bin/node. Keep the source and build output read-only under /srv/ath. Create unprivileged ath-api, ath-web, ath-backup and ath-monitor accounts. Allow ath-web to write only /srv/ath/frontend/.next/cache. Create that directory before starting Next.js. Keep all environment files out of the artifact.
2. Install [API](../deploy/ath-api.service) and [web](../deploy/ath-web.service) alongside the existing monitor and backup units. Verify service files with systemd-analyze verify and check the proxy with nginx -t. Review the proxy host, certificates and network policy before activation. Include the nginx template in the http context for the shared rate-limit zones. Keep the web and API ports private on 127.0.0.1. The template assumes port 4000 for Express, port 3000 for Next.js and a single trusted proxy. Configure TRUST_LOCAL_PROXY as true only with that topology.
3. Inject API-only settings through /etc/ath/api.env owned by root with mode 0600. Include the production environment, exact public HTTPS origin, verified Atlas connection, signing key and restricted HTTPS alert receiver. Never put backup, restore or seed secrets there. Run npm run preflight from backend with the same environment injected. This command checks syntax offline. It neither opens the database nor sends a notification. The service repeats preflight before startup. At connection time the API also requires a writable replica set or sharded cluster with session support and MongoDB 5 or newer. Use a currently supported server version.
4. Provision a separate encrypted storage mount at /mnt/ath-archive for the backup identity. Grant listing, create-new and read access. Enforce immutable retention and deny overwrites and deletion on the storage provider. Local file permissions alone do not provide immutability. Keep this directory and /var/backups/ath dedicated to the same key version. Never place the decryption key on the backup share. The timer service requires a real mount. Do not override the service paths or NODE_ENV in environment files.
5. The backup worker validates the local archive, creates the secondary copy exclusively and verifies every byte before local retention. A failure can leave an incomplete secondary copy. Quarantine it after investigating, run a fresh backup and verify recovery before promotion. The age job checks both directories hourly for short files, old timestamps and clock skew. This check cannot authenticate contents. Confirm the alarm for an absent mount, stopped timer, failed backup and unavailable webhook. Use the provider for long-term retention and point-in-time recovery.
6. For isolated restoration use NODE_ENV set to production with the dedicated recovery URI and matching key. Do not provide the app or backup URI to the recovery process. Use a separate cluster and block production routes at the network layer. A fresh database name alone cannot establish cluster isolation.
7. Require a successful alert drill, off-host restoration and shop acceptance before a release decision. The local tests used a second temporary directory. No external archive, production server or Linux timer was configured.

## Network, operations and rollback

- Use the API and web service units below on the co-located staging host. Bind frontend internally and firewall both internal ports. Route the public host through a TLS terminator with a valid certificate, HTTP redirect, automated renewal and restricted admin networking where appropriate. Route /api/v1 directly to Express on the same host and other requests to Next.js. Preserve the public Origin and Host. Replace incoming forwarding headers with trusted proxy values. Do not enable wildcard CORS.
- Check Secure, HttpOnly and SameSite=Strict cookies in the deployed browser, and test origin rejection, refresh, logout, admin access and client IP rate limiting. The in-memory limiter is per process. Apply a shared edge policy before scaling to multiple replicas. Do not cache authenticated API responses.
- Keep /health/live and /health/ready private. Liveness checks the process. Readiness pings MongoDB. Probe every 30 seconds, alert on three failures and remove failing instances from service. Verify startup logs and indexes before routing traffic.
- Ship JSON request logs to a restricted sink with a 30-day retention target. Capture request ID, status, route template, duration and method. Do not capture headers, cookies, bodies, connection strings or raw customer data. Alert on repeated database_startup_failed events, 5xx above 1% over five minutes, persistent 429 spikes and no verified daily archive in 26 hours. Configure notification recipients and prove delivery in staging.
- Record build ID, previous image, settings and recovery point before rollout. Drain traffic for incompatible changes. On failure stop new writes, preserve logs, switch both services back to the last compatible artifacts, retain newly rotated secrets and verify health, roles, stock, open invoices and cash totals. Do not overwrite live records with a snapshot. Reconcile intervening entries before any authorized database cutover.

## Backup and restoration

Enable managed Atlas backups with point-in-time recovery where available. The supplementary snapshot tool is for small databases, with a 64 MiB uncompressed serialization limit. It holds the snapshot in memory. Use managed recovery for larger deployments or collection schema changes. Pause DDL and index changes during the snapshot. The application collections are read in one snapshot session. The archive contains documents and standard application indexes, excluding active sessions and system collections. It does not reproduce database users, infrastructure, collection validators, views or arbitrary custom indexes.

From the backend directory with secrets injected, run the following for a manual backup.

```sh
npm run backup
```

The worker writes a unique private partial file, verifies authenticated decryption and decompression, then renames it to an .ath archive. Keep the AES-256-GCM key version in a separate secret manager with independently tested recovery access. Never store the key beside the archive. Monitor nonzero exits, space, archive sizes and age.

For a Linux deployment, review [service](../deploy/ath-backup.service) and [timer](../deploy/ath-backup.timer). Provision a dedicated account, read-only application tree at /srv/ath/backend, protected /etc/ath/backup.env and private /var/backups/ath. Verify node location, file permissions, service sandbox and identity. Install the units in /etc/systemd/system only after approval. Run systemd-analyze verify on both, reload the manager, start one supervised backup, then enable the timer and inspect list-timers and journal logs. The proposed schedule is daily at 02:00 UTC with missed-run catch-up. No timer was installed during this review.

Replicate encrypted archives to access-controlled immutable off-site storage. Configure provider lifecycle rules for 30 daily and 12 monthly copies and retain the necessary key versions. Never prune the only tested recovery point. These are proposed policies, not verified storage settings. Target a maximum daily snapshot gap of 24 hours. Establish actual recovery time with a production-sized staging drill.

On a segregated recovery host inject only RECOVERY_URI and the matching BACKUP_KEY, with production network access denied. Run the following with an approved archive.

```sh
npm run restore:isolated -- /private/approved-copy.ath
```

The restore verifies the archive before creating a new randomly named ath_recovery database. It does not accept a target database name, change the live application connection, or drop databases. A failure after database creation can leave a partial recovery database. Quarantine it and retry into another new database. Never point the recovery account at production.

Monthly, compare document counts, vouchers by reference, unique indexes, SKU balances versus movements, pending material, customer and supplier balances, advances, expenses, cash and trial balance. Test sign-in with fresh sessions in the isolated environment. Record time, recovery point, exceptions and sign-off. Require separate authorization for any production recovery or deletion.

## Staging acceptance checklist

- [ ] Restrict staging to approved testers through private networking. Give it separate DNS, keys, database and synthetic data. Substitute the real staging host and certificate paths in [the proxy template](../deploy/staging.nginx.conf). Run nginx -t before reload. Confirm direct internal ports are unreachable externally.
- [ ] Configure MONITOR_ORIGIN with the staging HTTPS origin in /etc/ath/monitor.env. Resolve that name to loopback on the probe host so the private health routes are reachable while hostname verification remains enabled. Check public health access is denied. Monitor the public homepage separately from another host to catch a total outage.
- [ ] Set ALERT_WEBHOOK to a restricted HTTPS receiver in monitor.env and separately in the API runtime. Set BACKUP_DIR in monitor.env to match backup.env. Keep both files root-owned mode 0600. Never give the monitoring identity database access or archive keys. API failures trigger at most one alert per process per five minutes. Use the log sink for sustained thresholds and failed notifications.
- [ ] Install all ath-* units together after review, including ath-alert@.service. Verify units with systemd-analyze, reload and test ath-probe.service as ath-monitor and ath-age.service as ath-backup. Enable ath-probe.timer and ath-age.timer alongside ath-backup.timer. Check minute probes and hourly freshness checks. Simulate a failed backup, stale archive and unavailable API in staging and confirm receipt with the on-call operator. Age only checks filename, size and modification time.
- [ ] The backup unit enables ATH_RETENTION after archive verification. It retains the newest seven, the last 30 days and monthly copies across the current and previous eleven months. Use a dedicated directory per key version and escrow keys separately. Verify off-host immutable recovery before enabling pruning. Keep older key versions until their last copy expires. Manually review archives the current key cannot authenticate.
- [ ] Record the previous build identifier, index changes, tested restore point, staging load results, log delivery, rollback rehearsal and approver. Stop promotion on any unresolved gate.

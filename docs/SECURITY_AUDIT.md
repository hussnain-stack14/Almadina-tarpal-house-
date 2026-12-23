# Security review

**Critical open incident.** A former backend example exposed database credentials, JWT signing material and an administrator password. Treat any matching or reused values as compromised. No live validity check, credential change or session revocation was performed.

## Scope and controls

Run npm run scan:secrets from the root. The check reports paths and categories without values. CI requests full history and runs node scripts/check-secrets.mjs --require-history. The supplied directory has no Git metadata. The real history remains unverified. A disposable two-commit repository proved detection of a removed fixture secret. Before release scan a complete authorized clone including all remote branches and tags. Separately review inaccessible refs, forks, caches, CI output, artifacts and shared copies. Pattern matching cannot prove absence of secrets. Private local environment files, binary and generated content are outside the working-tree text check. Ignore rules do not untrack existing files. Check tracked paths in the clone and remove any private files from the index with owner approval. Only safe example defaults and blank secret fields belong in templates.

The API applies a 64 KB JSON limit, route validation, authentication, role checks and an IP limiter of 300 per minute plus authentication throttling. Tests exercise malformed requests, anonymous access, expired database sessions, ownership, revocation and origin rejection. Loopback TLS verified secure HTTP-only Strict cookies and denied a foreign refresh. Next responses add framing, MIME, permissions and referrer protections. The CSP restricts framing, form targets, object embedding and base URLs. It does not restrict every script source. Validate shared throttling and proxy attribution before scaling beyond one instance.

## Protected read checks

The integration suite checks all 48 combinations. Entries show allowed groups only.

| Role | Permitted reads among the eight checked |
| --- | --- |
| Super Admin | Users, reports, sales, purchases, inventory, job work, admin orders, settings |
| Manager | All except users |
| Accountant | Reports, sales, purchases, inventory, job work, settings |
| Salesperson | Sales, inventory, admin orders, settings |
| Inventory Manager | Inventory, job work, settings |
| Customer | None |

Expense write checks and resource ownership supplement this matrix. It does not cover every operation in the [inventory](CONTROL_INVENTORY.md). Confirm staff access to settings with the business owner.

## Rotation procedure requiring explicit owner approval

1. Preserve access logs, record the exposure window, review unexpected database access, admin changes and transactions. Identify reused credentials and every consuming service. Secure an independent administrator recovery path. Agree on a maintenance window, session termination and rollback owner.
2. Provision a separate least-privilege database identity with a generated password in the secret manager. Test TLS, transactions and health with the replacement configuration. Switch all authorized consumers and retire the exposed identity promptly. Rotate backup access separately if affected.
3. Restrict sign-in during cutover. Reset affected administrators through a trusted administrative path with unique random passwords and verified ownership. Check roles and disable unauthorized accounts. Never run the development seed against production.
4. Generate fresh high-entropy signing material in secret storage. Deploy to all API instances together, drain old instances and revoke affected refresh sessions in the approved window. Confirm old access and refresh tokens fail, then verify fresh login, refresh and logout. Never share keys in chat or logs.
5. Reopen only after verifying health, role controls, ledger integrity and alert delivery. If necessary restore the previous application artifact with the new credentials or issue another replacement. Never restore compromised secrets. Document timestamps and key version IDs only. Coordinate any history cleanup separately.

## Additional local controls

- Production API startup checks the driver configuration before connecting and checks topology before accepting traffic. The deployment units restrict each process to its own account and writable paths. See [staging configuration](DEPLOYMENT_AND_RECOVERY.md).
- Origin checks precede request body parsing. Responses including early errors and readiness checks carry no-store. Compressed JSON requests are disabled. The public inquiry route accepts at most ten attempts per IP per ten minutes. The proxy template provides additional shared edge throttling for authentication and inquiries. Multi-host deployments still need a shared policy.
- Login runs a password comparison for unknown or inactive users. Password changes check that the hash is current before committing. Logout validates token type and algorithm. The browser shares in-flight session refreshes. These changes do not rotate credentials or revoke existing sessions on deployment.
- Browser policy restricts API connections to the same origin in production and restricts font, image, worker and media sources. Next.js inline script behavior remains unchanged. The internal rewrite requires HTTPS or loopback HTTP.
- CI uses read-only repository permissions, scans full reachable history and runs runtime dependency audits for each app. Local npm audits found zero reported runtime vulnerabilities at check time. They do not certify the code or dependency supply chain.

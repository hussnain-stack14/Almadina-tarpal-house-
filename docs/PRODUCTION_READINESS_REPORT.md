# Release decision

**7/10 · NO-GO for live production.** The latest hardening work strengthens the seven locally demonstrated areas. The three outstanding gates require external evidence, so the score stays at 7/10. This engineering assessment assigns one point per demonstrated area. Any unresolved critical incident blocks release regardless of score.

| Area | Points | Evidence |
| --- | ---: | --- |
| Accounting and custody | 1 | Reconciled cash, ledgers, inventory and material |
| Concurrency | 1 | Six concurrent accounts, duplicate submissions and rollback |
| Access controls | 1 | Six roles, origin, secure cookies and expiry |
| Browser workflows | 1 | Chrome shop audit, responsive suite and retry |
| Build and automation | 1 | Local lint, tests and builds passed |
| Local performance | 1 | Two optimized runs on 20,000 vouchers |
| Isolated recovery | 1 | Verified encrypted replica restored into a separate test database, wrong key rejected |
| Incident closure | 0 | Real history unavailable and credential rotation outstanding |
| Hosted operations | 0 | Staging, monitoring, managed recovery and rollback require proof |
| Shop acceptance | 0 | Printer hardware and representative peak-load sign-off outstanding |

## Local release candidate

The [security review](SECURITY_AUDIT.md) and [test evidence](TEST_RESULTS.md) describe startup validation, API protections, configuration checks, encrypted replica verification and synthetic load. The production API now binds to loopback. Use the documented co-located reverse proxy. A production deployment using a separate network topology requires a reviewed binding and proxy configuration.

## Steps before release

1. Security owner must approve the [rotation procedure and history audit](SECURITY_AUDIT.md). Verify previous credentials and affected sessions are invalid after the authorized change. The working-tree scan alone cannot close the incident.
2. Infrastructure owner must complete the [deployment checklist and recovery drill](DEPLOYMENT_AND_RECOVERY.md). Prove off-host restore, scheduled backup and failure notifications. The bounded 64 MiB snapshot utility requires managed recovery for larger datasets.
3. Review [performance and variability](PERFORMANCE_COMPARISON.md). Repeat against expected peak volume with separate users, realistic write traffic and external network latency. Verify index rollout and observe contention.
4. Shop owner must verify real prices, inventory, item photos, payment instructions, contact details and policies in staging. Review [test results, screenshots and sample PDFs](TEST_RESULTS.md) and print on actual hardware. Obtain separate explicit approval before any live release.

## Implementation map

- Repository controls in .gitignore, package.json, scripts/check-secrets.mjs and .github/workflows/check.yml.
- API and database work in backend/src, including app.js, finance.js, monitor.js and recovery.js. Test fixtures and checks in backend/tests.
- Web headers in frontend/next.config.mjs, incremental catalog in frontend/components/store.js and Chrome coverage in frontend/tests.
- Staging and timer templates in deploy. Reports, measurements, screenshots and synthetic PDFs in docs.

No production deployment, credential rotation, session invalidation, live backup scheduling or production data changes were performed.

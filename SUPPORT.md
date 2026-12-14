# Support and commercial service policy

## Current release status

The `2026.12.12` line is a beta/technical-preview release. Community support is best-effort through GitHub Issues. Security reports must follow the private process in [SECURITY.md](SECURITY.md).

This document is a commercial support baseline, not a binding service offer. Paid response targets become active only when included in a signed order, subscription, or support agreement.

## Support tiers

| Tier | Channel | Response commitment | Resolution commitment |
|---|---|---:|---:|
| Community | GitHub Issues | No SLA | No SLA |
| Standard commercial | Agreed private channel | 2 business days | Best effort, based on severity |
| Priority commercial | Agreed private channel | 1 business day | Target plan agreed per incident |

Business days are Monday–Friday in the agreed support timezone, excluding public holidays. Response means acknowledgement, triage, and an initial action plan; it does not mean a fix is complete.

## Severity

| Severity | Example | Target handling |
|---|---|---|
| P1 Critical | Production outage, data exposure, or security-critical failure | Immediate triage during the active support window |
| P2 High | Major documented feature unusable with no practical workaround | Prioritized investigation and workaround/fix plan |
| P3 Normal | Functional defect with a workaround | Scheduled maintenance or next suitable patch |
| P4 Low | Question, documentation issue, or enhancement request | Backlog/review according to capacity |

Security incidents are handled privately and take precedence over ordinary support tickets. Do not post credentials, personal data, or exploitable proof-of-concept details in public issues.

## Scope and prerequisites

Support applies to documented APIs and verified compatibility rows for the matching release artifacts. A support request should include:

- package and exact version;
- JavaScript browser/jQuery version, or Python/PHP runtime;
- framework and operating system;
- minimal reproduction and expected behavior;
- output from the relevant verification command.

Framework adapters, IE11, Chrome 109/Windows 7, jQuery versions, and other targets marked `Pending` in [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md) are not covered by a compatibility guarantee until separately verified or contractually agreed.

Support excludes custom forks, unreviewed generated artifacts, unsupported browser modifications, customer infrastructure outages, and third-party service outages unless an agreement explicitly states otherwise.

## Maintenance and lifecycle

- Security fixes target the current supported release line.
- Bug fixes may be delivered as patches or the next compatible release.
- Breaking changes require a migration note and follow [API-STABILITY.md](API-STABILITY.md) and [BACKWARD-COMPATIBILITY.md](BACKWARD-COMPATIBILITY.md).
- End-of-life dates, extended maintenance, and long-term-support periods must be stated in the applicable commercial agreement.

## Contact and escalation

Community requests use GitHub Issues. Security issues use the private reporting process in [SECURITY.md](SECURITY.md). Paid customers use the private channel named in their agreement; escalation contacts and service hours must be listed in that agreement.

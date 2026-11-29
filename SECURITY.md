# Security policy

## Supported versions

This project is pre-1.0. Security fixes target the current `main` branch and the latest published release. Older releases and deployed copies may need rebuilding from updated sources; separate maintenance branches are not currently supported.

## Reporting a vulnerability

On the project's GitHub repository, open **Security → Advisories → Report a vulnerability**, if private vulnerability reporting is enabled. Include the affected version/build commit, a minimal reproduction, expected impact and any proposed fix. Use synthetic data wherever possible.

If that option is unavailable, use a private contact method published by a repository maintainer on their GitHub profile. If no private channel is listed, open an issue asking for a security contact without exploit details, secrets, private card dumps or personal identifiers. Do not attach a private capture to a public issue. Acknowledge and disclosure dates should be agreed with the reporter; the project has no guaranteed response time or bug bounty.

Import parsing, browser code execution, unexpected transmission or persistence of imported data, export injection and dependency/build compromise are in scope. Ordinary mapping disagreements and unsupported hardware configurations belong in the finding or bug templates. A mapping problem that makes the planner emit unsafe candidates should also be reported; use a private route if disclosure would expose a separate exploitable vulnerability or private data.

## Privacy and operating boundaries

The application analyzes imported data locally in browser memory. It does not connect to a GPU or program hardware. Initial loading still requests static assets and deployment metadata. External source links navigate to third-party sites when opened. User-requested comparison and plan downloads can contain raw observations and fingerprints; treat them as private unless reviewed for publication.

The redacted-summary feature intentionally omits raw observations and most metadata. It is not permission to redistribute the original capture. Report accidental disclosures privately and rotate any exposed credentials through their issuer. A candidate is an offline analysis artifact requiring review, not a hardware safety guarantee.

# Maintenance and review

## Responsibility and decisions

Repository maintainers with merge permissions are responsible for review, releases and moderation. Contributors retain credit for their work; a source citation is not an endorsement by that author. No separate foundation, elected council or staffed support team is implied.

Keep changes focused and discuss substantial schema, codec, scoring or recommendation changes in an issue before merging. Review the behavior and evidence, not the contributor's status. Resolve routine implementation choices in the pull request. For a scientific disagreement, retain competing claims and document what observation could separate them. Do not settle a mapping by vote or citation count. Record the reason for a recommendation or evidence-policy decision in the PR and canonical YAML where applicable.

Prefer review by a maintainer other than the author. If only one maintainer is available, record the self-review and limitations rather than claiming independent review. Never manufacture independent experiments to satisfy policy thresholds. AI-assisted work is welcome, but its contributor must verify primary sources, licensing and behavior; generated text is not experimental evidence. Note material generated code or research assistance when it helps reviewers assess provenance.

Original contributions are submitted under the project's MIT license unless explicitly identified otherwise and accepted by maintainers. Contributors must have the right to submit them. Upstream material retains its own terms and attribution; public availability does not grant a redistribution license. No CLA, DCO sign-off or hardware ownership is required by the project.

Project-authored fictional capture fixtures are the explicit CC0-1.0 exception and must retain their synthetic label and permission statement.

## Review checklist

- Preserve stable IDs and backward compatibility where possible. Explain removals, schema changes and import/report compatibility in the changelog. Keep unknown values, aliases and conflicting evidence intact.
- Check primary-source locators, exact revisions, reuse terms, card scope and original labels. Separate readback from functional verification, and mirrors from independent tester lineages.
- For planner changes, inspect before/after fixture-plan summaries, unrelated-bit preservation, defect-mask protection and failure paths. Default-policy changes need explicit rationale and adequate comparable evidence.
- Run canonical-data validation, tests, production build and applicable browser checks. Review generated artifacts from CI; commit canonical inputs and the JSON Schema, not ignored build outputs.
- Do not publish raw captures without permission and review. Use clearly labeled fictional fixtures for tests. Keep notices in the deployed artifact.

## Repository settings after publication

These are GitHub administrative settings, not settings that local files can enable:

1. Enable private vulnerability reporting and publish a monitored private contact if one is available. Update the security/conduct policies when a reporting channel changes.
2. Protect the default branch (`master` in this repository) with pull-request review and the validation job as a required status check. Avoid force-pushes and deletion. Where practical, require review for workflow, schema and recommendation-policy changes. Add CODEOWNERS only when real maintainers or teams can be named.
3. Use GitHub Actions for Pages and restrict the `github-pages` deployment environment to the trusted deployment branch (`master` here). Grant deployment approval to actual maintainers if appropriate. PR workflows must remain read-only, without deployment secrets or `pull_request_target` execution of contributor code.
4. Enable Dependabot alerts and review its npm/Actions update PRs. Updates still require CI and review; this repository does not auto-merge them.

## Releases

Before tagging, update `package.json`, the lockfile root version, `data/schema-version.yaml` and `CHANGELOG.md` consistently. The release version is distinct from each entity's `schemaVersion`. Explain any incompatible schema change and migration path.

From a clean checkout with Node 24 and `npm ci`, run `npm run data:check`, `npm test`, `npm run data:summary`, `npm run build`, install Playwright Chromium and run the production browser suite (`PLAYWRIGHT_PRODUCTION=1`). On PowerShell, set `$env:PLAYWRIGHT_PRODUCTION = '1'` before the command. Review notices, source licenses and the static artifact; do not release research caches or private imports. An uncommitted local build is not a release.

Tag the reviewed commit and summarize data corrections, policy changes, compatibility and known limits in release notes. Pages deployments record the commit in `data/build.json`; deterministic exports use the database content digest. To correct a bad release, publish a correction with retained evidence/history. Do not silently replace a published tag or describe a reverted claim as experimentally disproved without evidence.

Workflow action references are pinned to official commit SHAs. Dependabot can propose pin updates. Verify changed pins against the upstream action, inspect changes and rerun validation; comments identify the tracked major version. See [GitHub's secure-use guidance](https://docs.github.com/en/actions/reference/security/secure-use).

---
status: accepted
---

# Handle PR events with a `pull_request` → `workflow_run` pair, not `pull_request_target`

Jira Sync needs the Jira PAT and the corp-connected runner for every PR, including PRs from forks. Since 2026-12-02 GitHub blocks `pull_request_target` by default in public repositories, so a repository admin would have to add an Actions event policy exception. Instead, an unprivileged `pull_request` workflow (`jira-sync-pr.yml`, GitHub-hosted runner, no permissions) only records the PR number. A `workflow_run` workflow (`jira-sync.yml`) runs code from `main` with the secrets, does the Jira work, and reports **Ticket check** on the PR's head commit through the Checks API. This is the pattern GitHub Security Lab recommends for privileged follow-up work.

## Considered Options

- **`pull_request_target` with an event policy exception**: this needs one workflow instead of two, but it relies on a repository or org policy exception. It also goes against GitHub's guidance to run `pull_request_target` only on isolated runners with no access to internal resources.

## Consequences

- The recorded PR number is untrusted, because a fork controls the `pull_request` run. The sync only uses it to choose which PR to read from the GitHub API. Every decision comes from GitHub and Jira data, so a wrong number only re-syncs some other PR correctly.
- A job in a `workflow_run` workflow doesn't show up on the PR, so Ticket check is posted explicitly through the Checks API. The same holds for runs triggered by issue edits.
- Workflows triggered by `workflow_run` only run from the default branch, so Jira Sync can't be tried end to end in CI until it has merged. Before that, test it locally with `--dry-run`.

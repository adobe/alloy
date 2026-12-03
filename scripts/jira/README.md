# Jira Sync

Jira Sync keeps Jira tickets in step with the adobe/alloy PRs that fix them. Terms are defined in [GLOSSARY.md](./GLOSSARY.md), and the decisions behind the design are in [docs/adr](./docs/adr).

## Linking a PR to a ticket

In the PR description, write a closing keyword followed by a Jira link. Each ticket needs its own keyword:

```md
Fixes https://jira.corp.adobe.com/browse/PDCL-12345
Closes [PDCL-12346](https://jira.corp.adobe.com/browse/PDCL-12346)
```

The keywords are GitHub's: close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved, in any case, with an optional colon. A PR can also close a GitHub issue (`Fixes #123`). Every Jira link in that issue's description then counts as a linked ticket. This is how PRs from outside contributors get a ticket: a member adds the Jira link to the PR or the issue.

A Jira link without a keyword is only a mention. Jira Sync ignores it and warns about it.

## Ticket check

Every PR gets a **Ticket check**. It passes when the PR has at least one linked ticket that exists and isn't locked. Dependabot PRs skip it. If Jira can't be reached the check fails, and an admin can override it. Warnings show up only in the Jira Sync comment on the PR and never fail the check.

## What happens to tickets

All tickets get a link back to the PR. Statuses and fix versions change only for tickets in managed projects (PDCL).

| When | Status | Fix versions |
| --- | --- | --- |
| The PR is a draft | In Progress | |
| The PR is open, or merged into a branch other than main | Review (In Progress for Bugs, which have no Review) | |
| The PR lands on main | Verification, resolution Fixed | adds "{release name} Next" for each affected package |
| The PR is closed without merging | In Progress, if no other PR is still live | |
| A stable release includes the PR | Closed, resolution Fixed | replaces "{release name} Next" with "{release name} {version}" |

- A ticket's status comes from all of its PRs, and the least advanced one decides (ADR 0002). A stable release closes a ticket even if another of its PRs is still open.
- Locked tickets (ones with a release version, or Closed) are never changed (ADR 0004).
- PRs from forks by non-members cause no Jira changes until they land.
- Affected packages are the packages named in the PR's changesets, plus every package that depends on them.

| Package | Release name |
| --- | --- |
| `@adobe/alloy` | Alloy Web SDK |
| `reactor-extension-alloy` | Alloy Web SDK Extension |
| `@adobe/alloy-node` | Alloy Server SDK |
| `@adobe/alloy-core` | Alloy Core |

Every Jira change is listed in the workflow's job summary. Jira Sync never comments on tickets.

## How it runs

GitHub-hosted runners can't reach `jira.corp.adobe.com` (ADR 0001), and GitHub blocks `pull_request_target` by default in public repos (ADR 0005). So Jira Sync is split into two workflows:

- [`jira-sync-pr.yml`](../../.github/workflows/jira-sync-pr.yml) runs on `pull_request` with no permissions, and only records the PR number.
- [`jira-sync.yml`](../../.github/workflows/jira-sync.yml) runs code from main on the corp-connected runner. It holds the Jira token and runs `node scripts/jira/sync.js event`. Its triggers:
  - `workflow_run` after the PR workflow: syncs the PR and posts Ticket check.
  - `workflow_run` after "Version and Publish": syncs any stable release that run published.
  - `issues: edited`: syncs the open PRs that link the issue.
  - `workflow_dispatch`: syncs one PR, or one stable release by tag.

It never checks out or runs PR code. It uses Node built-ins only, so the job needs no `pnpm install`.

## Setup

1. Add the repository secret `JIRA_PAT`, a Jira personal access token that can transition PDCL tickets and manage PDCL versions.
2. Optional: set the repository variable `JIRA_SYNC_RUNNER` to the corp-connected runner label. The default is `atscloud`.
3. Rename the existing "Web SDK …" Jira versions to their release names. The script prints its plan first:
   ```sh
   JIRA_PAT=… node scripts/jira/renameReleaseVersions.js          # plan
   JIRA_PAT=… node scripts/jira/renameReleaseVersions.js --apply  # rename
   ```
4. After the workflows are on main, make **Ticket check** a required status check.

## Running locally

You need the corporate network (VPN). `--dry-run` reads from Jira and GitHub but writes nothing; it prints what it would change.

```sh
export JIRA_PAT=…  GITHUB_TOKEN=$(gh auth token)
node scripts/jira/sync.js pr 1607 --dry-run
node scripts/jira/sync.js issue 1628 --dry-run
node scripts/jira/sync.js release --tag @adobe/alloy@2.37.1 --dry-run
```

Tests: `pnpm exec vitest run --project scripts scripts/jira`.

## Code map

| File | Role |
| --- | --- |
| `sync.js` | Command line and GitHub event dispatch |
| `syncPullRequest.js` | Syncs one PR: tickets, PR comment, Ticket check |
| `syncRelease.js` | Syncs a stable release: release versions, closing tickets |
| `syncIssue.js` | Re-syncs the PRs that link an edited issue |
| `links.js` | Parses closing keywords, Jira links, and linked issues |
| `status.js` | Works out a ticket's status and finds workflow paths |
| `tickets.js` | Ticket operations in Jira: PR links, fix versions, transitions |
| `versions.js` | Release names, fix versions, affected packages, locked tickets |
| `config.js` | Managed projects, PDCL workflow graphs, release names |
| `jiraClient.js`, `githubClient.js`, `git.js` | Thin API and git clients |

# Jira Sync

Jira Sync keeps Jira tickets in step with the adobe/alloy PRs that fix them. Terms are defined in [GLOSSARY.md](./GLOSSARY.md), and the decisions behind the design are in [docs/adr](./docs/adr).

## Linking a PR to a ticket

In the PR description, write a closing keyword followed by a Jira link. Each ticket needs its own keyword:

```md
Fixes https://jira.corp.adobe.com/browse/PDCL-12345
Closes [PDCL-12346](https://jira.corp.adobe.com/browse/PDCL-12346)
```

The keywords are GitHub's: close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved, in any case, with an optional colon. That makes the ticket a **linked ticket**: the PR fixes it, so its status and fix versions follow the PR.

A Jira link without a keyword, to a ticket in any project, makes it a **mentioned ticket**: it gets a link to the PR, and nothing else changes.

Only text by people with write access to adobe/alloy counts:

- The description counts when the PR's author has write access. That covers every PR from a branch in adobe/alloy.
- A comment counts when its author has write access, on any PR. This is how a maintainer links a ticket to a PR from an outside contributor: comment `Fixes https://jira.corp.adobe.com/browse/PDCL-12345`.
- The description of a PR from an outside contributor never counts.

Quoted lines, code, and HTML comments don't count anywhere. PR links are never removed: if a PR stops naming a ticket, delete the link in Jira by hand.

## Ticket check

Every open PR gets a **Ticket check**. It passes when the PR has at least one linked ticket from text that counts. It can't check that the ticket exists, because the planner doesn't talk to Jira; missing and Closed tickets show up as warnings in the Jira Sync run that applies the changes. Dependabot PRs pass without a ticket.

## What happens to tickets

Linked and mentioned tickets get a link back to the PR, titled like `adobe/alloy#1660`. Statuses and fix versions change only for linked tickets in managed projects (PDCL).

| When | Status | Fix versions |
| --- | --- | --- |
| The PR is a draft | In Progress | |
| The PR is open, or merged into a branch other than main | Review (In Progress for Bugs, which have no Review) | |
| The PR lands on main | Verification, resolution Fixed | adds "{release name} Next" for each affected package |
| The PR is closed without merging | unchanged; the PR link is struck through | |
| A stable release includes the PR | Closed, resolution Fixed | adds "{release name} {version}" and removes "{release name} Next" for each affected package in the release |

- Tickets only move forward (ADR 0002): New → In Progress → Review → Verification → Closed. A ticket that is already further along keeps its status and just gets the PR link. So once a PR lands, a follow-up PR adds its link (and its next versions when it lands) but never moves the ticket back.
- Every change only accumulates, so the order plans are applied in doesn't matter, and applying one twice changes nothing (ADR 0004). PR links are never removed, and a struck-through link stays struck through. Release versions are only added. A package's next version is removed when the ticket gets a release version for that package, and never added back.
- Affected packages are the packages named in the PR's changesets, plus every package that depends on them.

| Package | Release name |
| --- | --- |
| `@adobe/alloy` | Alloy Web SDK |
| `reactor-extension-alloy` | Alloy Web SDK Extension |
| `@adobe/alloy-node` | Alloy Server SDK |
| `@adobe/alloy-core` | Alloy Core |

Every Jira change and warning is listed in the job summary of the Jira Sync run that applied it. Jira Sync never comments on tickets or PRs.

## How it runs

GitHub-hosted runners can't reach `jira.corp.adobe.com` (ADR 0001), and GitHub blocks `pull_request_target` by default in public repos. So Jira Sync is split in two (ADR 0005): planning talks to GitHub only and runs on GitHub-hosted runners; applying talks to Jira only and runs on the corp-connected runner. Neither ever runs PR code.

1. [`jira-sync-pr.yml`](../../.github/workflows/jira-sync-pr.yml) ("Jira Sync PR Event") runs on `pull_request` with no permissions. It only records the PR number and, after an edit, the previous description. Nothing it records is trusted.
2. [`jira-sync-plan.yml`](../../.github/workflows/jira-sync-plan.yml) ("Jira Sync Plan") runs code from main after each PR event, after each PR comment with a Jira link, or by hand. It reads the PR, its comments, and who has write access from GitHub, posts Ticket check, and uploads the plan.
3. [`version-and-publish.yml`](../../.github/workflows/version-and-publish.yml) plans the changes for any stable release it tags, and uploads them.
4. [`jira-sync.yml`](../../.github/workflows/jira-sync.yml) ("Jira Sync") runs on the corp-connected runner and holds the Jira token. After either planning workflow completes on this repository (never a PR run), it downloads the plan, checks it, and applies it. All runs wait in one queue (`queue: max`), so no plan is dropped.

To sync a PR or a stable release by hand, run "Jira Sync Plan" with `pr` or `release_tag`.

A plan is a JSON array of Jira changes, uploaded as the `jira-changes` artifact:

```json
[
  {
    "ticket": "PDCL-1234",
    "links": [{ "url": "https://github.com/adobe/alloy/pull/1660", "resolved": false }],
    "status": "Verification",
    "addFixVersions": ["Alloy Web SDK Next"]
  },
  { "ticket": "OTHER-77", "links": [{ "url": "https://github.com/adobe/alloy/pull/1660", "resolved": false }] },
  { "releaseVersion": "Alloy Web SDK 2.38.0", "project": "PDCL", "releaseDate": "2026-12-10" }
]
```

A ticket change can also have `removeFixVersions`. `resolved: true` strikes the link through. A `releaseVersion` change creates the version if needed and marks it released, dated with the release commit. The apply step checks every field before writing anything, reads each ticket first, and only writes what differs.

Jira Sync uses Node built-ins only, so no job needs `pnpm install`.

## Setup

1. Add the repository secret `JIRA_PAT`, a Jira personal access token that can transition PDCL tickets and manage PDCL versions.
2. Rename the existing "Web SDK …" Jira versions to their release names. The script prints its plan first:
   ```sh
   JIRA_PAT=… node scripts/jira/renameReleaseVersions.js          # plan
   JIRA_PAT=… node scripts/jira/renameReleaseVersions.js --apply  # rename
   ```
3. After the workflows are on main, make **Ticket check** a required status check.

## Running locally

Planning needs only a GitHub token; without `--post-check` it posts nothing. A personal token needs push access to adobe/alloy to check who else has write access; without it, only descriptions of PRs from branches in adobe/alloy count. Applying needs the corporate network (VPN); `--dry-run` reads from Jira but writes nothing, and prints what it would change.

```sh
export GITHUB_TOKEN=$(gh auth token)
node scripts/jira/sync.js plan pr 1607 --out /tmp/pr.json
node scripts/jira/sync.js plan release --tag @adobe/alloy@2.37.1 --out /tmp/release.json

export JIRA_PAT=…
node scripts/jira/sync.js apply /tmp/pr.json --dry-run
node scripts/jira/sync.js apply /tmp/release.json --dry-run
```

Tests: `pnpm exec vitest run --project scripts scripts/jira`.

## Code map

| File | Role |
| --- | --- |
| `sync.js` | Command line: `plan` and `apply` |
| `references.js` | Which tickets a PR links and mentions, from text by people with write access |
| `planPullRequest.js` | Plans one PR's changes and decides Ticket check |
| `planRelease.js` | Plans a stable release's changes |
| `applyChanges.js` | Checks a plan and applies it to Jira |
| `links.js` | Parses closing keywords and Jira links |
| `status.js` | Maps PR states to statuses, decides which moves go forward, and finds workflow paths |
| `tickets.js` | Ticket operations in Jira: PR links, fix versions, transitions |
| `versions.js` | Release names, fix versions, affected packages |
| `config.js` | Managed projects, PDCL workflow graphs and status order, release names |
| `jiraClient.js`, `githubClient.js`, `git.js` | Thin API and git clients |

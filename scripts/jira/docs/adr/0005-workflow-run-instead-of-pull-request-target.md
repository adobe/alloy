---
status: accepted
---

# Plan on GitHub from trusted text, apply on the corp-connected runner

Jira Sync needs the Jira PAT and the corp-connected runner to write Jira. Since 2026-12-02 GitHub blocks `pull_request_target` by default in public repositories, so a repository admin would have to add an Actions event policy exception. Instead Jira Sync is split by what each part talks to:

- `jira-sync-pr.yml` runs on `pull_request` with no permissions, and only records the PR number as an artifact. It runs PR code for fork PRs, so the number is only a pointer.
- `jira-sync-plan.yml` runs code from main on a GitHub-hosted runner, after each PR event (`workflow_run`), after each PR comment with a Jira link (`issue_comment`), or by hand. It talks to GitHub only: it reads the PR, its comments, and who has write access, posts Ticket check through the Checks API, and uploads a plan of Jira changes. "Version and Publish" plans stable releases the same way.
- `jira-sync.yml` runs code from main on the corp-connected runner, holds the Jira PAT, and talks to Jira only: it downloads a plan, checks it, and applies it.

Only text by people with write access to the repository drives Jira: the description when the PR's author has write access, and comments by users with write access, on any PR. The planner checks write access with `GET /repos/{owner}/{repo}/collaborators/{username}/permission` (Metadata: read, which every `GITHUB_TOKEN` has). A PR from a branch in the repository counts as written by someone with write access without a lookup.

## Considered Options

- **`pull_request_target` with an event policy exception**: one workflow instead of three, but it relies on a policy exception, and goes against GitHub's guidance to run `pull_request_target` only on isolated runners with no access to internal resources.
- **Planning in the `pull_request` run** (an earlier design): Ticket check is then an ordinary job, but for fork PRs the plan comes from code the fork controls, so it can't be trusted, and a maintainer can't fix a fork PR's ticket without the description.
- **Planning on the corp-connected runner** (the first design): one privileged job reads GitHub and writes Jira. Splitting it keeps the job with the Jira PAT to Jira alone, and the job that can post checks off the corp network.
- **Trusting `author_association`**: free, but MEMBER means any member of the adobe organization, and the `GITHUB_TOKEN` sees private organization members as CONTRIBUTOR.

## Consequences

- The description of a PR from an outside contributor never changes Jira, before or after it merges. A maintainer links its tickets with a comment, which also makes Ticket check pass.
- `workflow_run` matches workflows by name, and a PR can add a workflow with any name. So `jira-sync.yml` applies a plan only from a run of `jira-sync-plan.yml` or `version-and-publish.yml` in this repository that wasn't triggered by a PR (`event` isn't `pull_request` or `pull_request_target`). Those runs execute code from main, or from a branch that only people with write access can push.
- The recorded PR number only points the planner at a PR, which it then reads from GitHub. A wrong number re-syncs some other PR correctly.
- A failed write-access lookup counts as no write access, with a warning in the planner's log.
- Ticket check can only check that the PR has a linked ticket. Missing and Closed tickets show up as warnings in the apply run's job summary, where the PR author won't see them.
- The chain `pull_request` → `jira-sync-plan.yml` → `jira-sync.yml` is two `workflow_run` levels; GitHub allows three.
- Every apply run waits in one concurrency group with `queue: max`, so no plan is dropped and no two plans update a ticket at once. GitHub keeps up to 100 waiting runs and cancels any beyond that. The order they run in doesn't matter (ADR 0004).
- Workflows triggered by `workflow_run` and `issue_comment` only run from the default branch, so planning and applying can't be tried end to end in CI until they have merged. Before merging, test locally: `plan` with a GitHub token, `apply` with `--dry-run`.

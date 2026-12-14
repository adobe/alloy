---
status: accepted
---

# Run Jira Sync on a corp-connected self-hosted runner

GitHub-hosted runners cannot reach `jira.corp.adobe.com`. It resolves to an internal address, and off the corporate network it redirects to a Banyan zero-trust sign-in page. The [runner docs](https://wiki.corp.adobe.com/display/git/GitHub+Actions+Runners) say runners have no corporate connectivity, and SCM-7391 closed with "we are not supporting Actions pulling data from Jira". So Jira Sync runs as GitHub Actions jobs on the corp-connected self-hosted runner this repo already uses for SonarQube (`atscloud`). The sync logic is a standalone Node CLI, so it can move to ARC runners or to a poller on the corp network without a rewrite.

## Considered Options

- **GitHub-hosted runners (`ubuntu-latest`)**: these have no network path to Jira. This is why the design in PR #1553 could not work as written.
- **ARC corp-connected runners**: these are the intended replacement for ATSCloud, but they need onboarding, and it is unclear whether a public repo may use them.
- **A poller on the corp network that reads GitHub and writes Jira**: this works under any runner policy, but it adds a service that someone has to host and own.

## Consequences

- Jobs that hold a Jira credential run on a self-hosted runner for a public repo. They must only run workflow code from `main` (`workflow_run`; see ADR 0005), must never check out or execute PR code, and only apply plans made by workflows that run code from `main`. They talk to Jira only; GitHub is read on GitHub-hosted runners.
- ATSCloud runners are being retired. Moving off them means changing the `runs-on` label in `jira-sync.yml`, not the code.

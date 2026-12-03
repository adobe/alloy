---
status: accepted
---

# Derive a ticket's status from all of its PRs

Jira Sync does not apply "the status for this event" to a ticket. Each time something happens to a PR, it works out the status of every linked ticket again, from all the PRs that have a PR link on that ticket. A PR closed without merging is ignored while the ticket has any other PR. The ticket's PR links are the record of which PRs belong to it, so no search across PR descriptions is needed. In the usual case of one PR per ticket, this costs one extra Jira call per ticket. In return, re-runs and missed events are harmless, and closing one of several PRs cannot drag a ticket backwards.

## Considered Options

- **One status per event** (PR opened → Review, PR closed → In Progress, and so on): one call cheaper, but it gets tickets with several PRs wrong. For example, if PR A has landed and PR B is closed unmerged, the ticket would go back to In Progress.
- **Searching every PR description for the ticket**: this would be expensive. It isn't needed, because the ticket's PR links already list its PRs.

## Consequences

- PR links have to stay accurate. When a ticket no longer appears as a linked ticket in a PR's description, its PR link to that PR has to go too.

---
status: accepted
---

# Jira changes only accumulate

Every change Jira Sync makes in Jira only adds something or moves something forward. So plans give the same result whatever order they are applied in, and applying one again changes nothing. Plans are made independently (one per PR event, comment, or release) and wait in a queue that GitHub doesn't promise to keep in order, so the result must not depend on the order.

- **Status** only moves forward (ADR 0002), so the most advanced status any plan asks for wins, and Closed is final.
- **PR links** are only added, never removed. A link's title comes from the PR's URL alone ("adobe/alloy#1660"), and once a link is struck through (the PR was released or abandoned), it stays struck through.
- **Release versions** are only added. A release name's next version is removed when the ticket gets a release version for that release name, and never added to a ticket that already has one, so a late landing can't bring it back.
- **Versions** are created when a plan names them, and once released, stay released, with the release commit's date.

A stable release closes each ticket a released PR links and gives it the release versions of the packages the PR affects. A follow-up PR that names the ticket later adds its PR link and, if it lands, the next version of any package not yet released on the ticket. A later release that includes it adds that release's versions too. The status never goes back.

## Considered Options

- **Locking released tickets** (the earlier rule: no changes at all once a ticket has a release version or is Closed): whether a change applies then depends on what was applied before it. For example, a follow-up PR's next version for another package is kept or dropped depending on whether its plan or the release's is applied first.
- **Removing a ticket's PR link when the PR stops naming it**: removing and adding conflict when applied out of order, and a missed event leaves the link anyway.
- **Titling links with the PR's title**: the last plan applied would decide the title.
- **Dating releases with the day the plan is made**: two runs on different days would disagree.

## Consequences

- A ticket the PR stops naming keeps its PR link. Delete it by hand.
- A reopened PR's link stays struck through.
- A ticket someone closed by hand still gets next versions when a PR that links it lands, and release versions when it ships.
- The project gets a next version as soon as any plan names it, even if every ticket skips it.

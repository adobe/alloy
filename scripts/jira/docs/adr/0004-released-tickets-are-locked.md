---
status: accepted
---

# Released tickets are locked

Once a ticket has a release version, or is Closed, Jira Sync never changes it again: no status change, no fix version change, no new PR link. A bug found later in released work gets a new ticket, so each ticket stays an accurate record of what shipped in which release. Both signals are visible on the ticket. The release version is set when the work ships. Closed also covers tickets that shipped without a fix version and tickets someone closed by hand. A stable release closes and locks every ticket linked from a released PR, even if another of its PRs is still open. That PR, like any PR that names a locked ticket, gets a warning instead.

## Considered Options

- **Letting a later PR move a released ticket again** (for example, back to Review for a follow-up fix): rejected, because it blurs which release fixed what.

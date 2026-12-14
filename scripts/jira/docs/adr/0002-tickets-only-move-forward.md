---
status: accepted
---

# Tickets only move forward

Jira Sync moves a linked ticket toward the status for its PR's state (draft: In Progress; open: Review; landed: Verification; released: Closed), but only forward along New → In Progress → Review → Verification → Closed. A ticket that is already as far along or further keeps its status, and only gets the PR link. A closing keyword means the PR is the end of that ticket: once one PR has landed and the ticket is in Verification, a follow-up PR that names it adds its PR link (and, when it lands, its next versions) but never moves the ticket back to Review. An abandoned PR doesn't move its tickets at all, and converting a PR back to a draft doesn't either.

Each plan is made from one PR, without reading Jira (ADR 0005), so it can't see a ticket's other PRs. Moving only forward is what makes that safe: the order of events, and how many PRs a ticket has, can't drag a ticket backwards. The apply step enforces it, because it reads the ticket's status before moving it.

## Considered Options

- **Deriving the status from all of a ticket's PRs, least advanced first** (the first design): it needs the ticket's PR links from Jira while planning.
- **The latest PR event wins**: simple, but a follow-up PR or a closed duplicate drags a fixed ticket backwards.
- **Moving a ticket back to In Progress when its only PR is abandoned**: needs to know the ticket's other PRs, and moves backwards.

## Consequences

- A ticket that needs to go back (a landed fix turned out wrong) is moved by hand.
- Statuses outside the order (custom ones) are never moved from or to. Blocked counts as In Progress, and the statuses before work starts (New, Ready, Needs More Info, IceBox) count as before In Progress.
- An abandoned PR's ticket keeps the status it had. Move it by hand if no other PR will pick it up.
- Because the most advanced status wins, the order plans are applied in doesn't change a ticket's status (ADR 0004).

---
status: accepted
---

# PR descriptions drive Jira, not version-controlled ticket files

Jira Sync takes everything it needs from GitHub events: Jira links, with or without a closing keyword, in the PR description and in comments, from people with write access (ADR 0005), plus PR state and stable releases. PR #1553 proposed `.jira/*.yml` files describing ticket changes, applied on merge. We rejected that design because it makes every PR carry Jira data, duplicates what is already in Jira, and only acts on merge. Opening, closing and releasing a PR also need to update tickets. The low-level parts of #1553 are reused: the Jira REST client with dry-run support, and the code that adds a PR link to a ticket without creating duplicates.

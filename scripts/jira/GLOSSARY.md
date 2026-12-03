# Jira Sync

Keeps Jira tickets in step with the adobe/alloy pull requests that fix them. Each linked ticket gets a link back to its PR and, in managed projects, follows the PR's progress through review, landing, and release.

## Language

### Linking

**Closing keyword**:
One of close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved (any case, optional colon) written directly before a Jira link in a PR description.
_Avoid_: magic word, trigger word

**Jira link**:
A URL to a Jira ticket's browse page, written bare or as a markdown link. A bare key such as `PDCL-123` is not a Jira link.
_Avoid_: ticket reference, ticket key

**Linked ticket**:
A Jira ticket that a PR names, either directly with its own closing keyword followed by a Jira link, or through a linked issue whose description contains a Jira link to it.
_Avoid_: related ticket, referenced ticket

**Linked issue**:
A GitHub issue in adobe/alloy that a PR description names with its own closing keyword.
_Avoid_: related issue

**Mentioned ticket**:
A Jira ticket that appears in a PR description without a closing keyword in front of it.
_Avoid_: linked ticket

**PR link**:
The link on a Jira ticket that points back to a PR that has it as a linked ticket.
_Avoid_: remote link, web link

### Pull requests

**Trusted PR**:
A PR opened from a branch in adobe/alloy, or opened by a member or collaborator of the repository.
_Avoid_: internal PR

**Ticket check**:
The required PR check that passes when the PR has at least one linked ticket that exists and is not locked.
_Avoid_: Jira check, ticket validation

**Landed PR**:
A PR merged into main. A PR merged into any other branch has not landed.
_Avoid_: merged PR (when you mean merged into main)

**Released PR**:
A landed PR whose landing commit is part of a stable release.
_Avoid_: shipped PR, published PR

**Abandoned PR**:
A PR closed without being merged into any branch.
_Avoid_: closed PR (GitHub also calls merged PRs closed), rejected PR

### Releases

**Stable release**:
A published package version with no prerelease suffix, such as `2.38.0`.
_Avoid_: release (on its own), GA

**Beta release**:
A prerelease package version, such as `2.38.0-beta.2`, published automatically when changes reach main.
_Avoid_: prerelease, nightly

**Affected package**:
A package named in one of a PR's changesets, or any package that depends on one, directly or indirectly.
_Avoid_: changed package, touched package

### Jira

**Managed project**:
A Jira project whose ticket statuses and fix versions Jira Sync changes. PDCL is the only one today.
_Avoid_: allowlisted project

**Release name**:
The name Jira uses for one package's releases, always starting with "Alloy": Alloy Web SDK, Alloy Web SDK Extension, Alloy Server SDK, Alloy Core.
_Avoid_: product name, Jira project

**Next version**:
The unreleased fix version "{release name} Next". It holds tickets whose PRs have landed but are not released yet.
_Avoid_: upcoming version, placeholder version

**Release version**:
The fix version "{release name} {package version}" for one stable release, such as "Alloy Web SDK 2.38.0".
_Avoid_: Jira release (on its own), version (on its own)

**Locked ticket**:
A ticket that already has a release version, or is Closed.
_Avoid_: released ticket, frozen ticket

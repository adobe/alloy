<!--- The title above will be used as a bullet point in the release notes. -->
<!--- In general, start the title with a past tense verb (i.e. added, optimized, removed.) -->
<!--- For bug fixes, start with "fixed" (i.e. fixed an issue, fixed broken.) -->
<!--- For PRs that should not be included in the release notes, attach the label "ignore-for-release" -->

## Changed Packages
<!--- Indicate which package your changes directly affect. -->
<!--- (i.e., do not choose the extension if it's only change is updating its core version). -->
- [ ] core
- [ ] browser (Web SDK)
- [ ] node (Node.js SDK)
- [ ] reactor-extension
- [ ] browser sandbox
- [ ] node sandbox
- [ ] shared tooling, CI, or documentation

## Description and Motivation

<!--- Describe what changed, why it is needed, and what problem it solves. -->

## Related Issue

<!--- This project only accepts pull requests related to open issues -->
<!--- If suggesting a new feature or change, please discuss it in an issue first -->
<!--- If fixing a bug, there should be an issue describing it with steps to reproduce -->
<!--- Please link to the issue here: -->
<!--- Link each Jira ticket this PR closes with its own closing keyword and a Jira link, as below. Ticket check fails without one. -->
<!--- Jira links in descriptions only count for authors with write access. Outside contributors can leave this out: a maintainer links the ticket in a comment. See scripts/jira/README.md. -->

Fixes https://jira.corp.adobe.com/browse/PDCL-

## Screenshots (if appropriate):

## Documentation
<!-- Significant consumer-facing changes should be documented -->

## Testing & Validation

<!--- List commands/suites run and their results, plus Sandbox or other manual checks. -->
<!--- Explain any checks not run or not applicable, and note remaining validation gaps. -->

## Risks & Mitigations

<!--- Describe potential regressions or compatibility, performance, security, or privacy impacts, and how they are mitigated. -->
<!--- Include rollout or rollback considerations if applicable. If no significant risks are expected, briefly explain why. -->

## Types of changes

<!--- What types of changes does your code introduce? Put an `x` in all the boxes that apply: -->

- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Improvement (non-breaking change which does not add functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to change)

## Checklist:

<!--- Run `pnpm changeset` if this needs a release with a changelog entry, `pnpm changeset --empty` if it needs a release without one, or push without a changeset if no release is needed. -->
<!--- For more information about the changesets or the release process, see https://github.com/adobe/alloy/wiki/Release-process -->
<!--- Go over all the following points, and put an `x` in all the boxes that apply. -->
<!--- If you're unsure about any of these, don't hesitate to ask. We're here to help! -->

- [ ] I have added a Changeset file with a consumer-facing description of my changes.
- [ ] I have signed the [Adobe Open Source CLA](https://opensource.adobe.com/cla.html) or I'm an Adobe employee.
- [ ] I have made any necessary test changes and all tests pass.
- [ ] I have run the Sandbox successfully.

# Git Tag and Release

A composite GitHub Action that validates pull request descriptions and, when a valid PR is merged into `main` or `master`, updates a changelog and creates semantic-version Git tags.

## Use the action

Add a workflow to the consuming repository (replace `OWNER/REPOSITORY` with this repository and pin the ref to a release):

```yaml
name: pr-workflow

on:
  pull_request:
    types: [opened, edited, reopened, closed, ready_for_review, converted_to_draft]
    branches:
      - main
permissions:
  id-token: write
  contents: write
concurrency:
  # PR merge runs share one lock `changelog-update` and are never cancelled.
  # All other runs cancel the previous run from the same PR (`validate-<PR number>`).
  group: ${{ (github.event.action == 'closed' && github.event.pull_request.merged == true) && 'changelog-update' || format('validate-{0}', github.event.pull_request.number) }}
  cancel-in-progress: ${{ github.event.action != 'closed' }}
jobs:
  pr-workflow:
    runs-on: ubuntu-latest
    steps:
      - name: Validate PR and create release
        id: tag-and-release
        uses: <OWNER>/pr-validate-and-release@main  ## Replace OWNER with the exact value
        with:
          changelog-file: CHANGELOG.md
```

The action checks out the PR commit with full history and tags. `contents: write` is required so it can commit the changelog and push release tags; `pull-requests: read` is required to check whether listed dependent PRs are merged. It validates PR descriptions on the listed events, but only creates a release after a merge into `main` or `master`. The `new-tag` output is empty when no release is created.

```yaml
- name: Show created tag
  if: steps.tag-and-release.outputs.new-tag != ''
  run: echo "Created ${{ steps.tag-and-release.outputs.new-tag }}"
```

The repository's [`git-tag-and-release.yaml`](./git-tag-and-release.yaml) is a local-use example. Because it uses `./`, it checks out this repository first; consumers using the published action do not need that checkout step.

## Pull request description format

The action requires a pull request with the title of at least four words, and the PR body following this template (Suggest adding it as`.github/pull_request_template.md` in your repo). 

```markdown
### Version bump at:
- [ ] major
- [ ] minor
- [x] patch

### Changes:
- [ ] Non-Breaking Changes:

- [ ] Breaking Changes:

- [ ] Upgrading:


### Background
- [ ] JIRA Story: https://godaddy-corp.atlassian.net/browse/EP-<XXXXX>
- [ ] Dependent PRs:
  - [ ] [gdcorp-ecomm/pr-test/pull/1]
  - [ ] [gdcorp-ecomm/pr-test/pull/1]

### Goal(s)
<!-- Describe your motivating factors, and/or things you are trying to accomplish.
This helps reviewers understand whether the pull request is appropriate and will fix the problem you are seeking to solve. -->

### Description of Changes (optional)
<!-- Describe what groups of files were changed, and summarize what you changed.
If you have a lot of files, but they have repetitive changes, describe the group of files by type of change to help reviewers quickly get through them.
Giving path prefixes is very helpful in locating lots of files to review with the same change.

Explain complicated or subtle changes that might be elicit questions from a reviewer or require more studying.
The key here is to present your work in a clear way to reduce the back-and-forth time of questions. -->

### Test Results
<!-- Explanation of the tests, and how they validate the change.
Links or text output blocks from workflows and/or other processes that illustrate success.o
Upload screen captures to help reduce the time it takes to verify the tests. -->
```

Select exactly one of `Major`, `Minor`, or `Patch`. A major bump requires checked `Breaking changes` and `Upgrade` (or `Upgrading`) items under `Changes`, plus a non-empty `Description of PR`. Minor and patch bumps require a checked `Non-breaking changes` item and must not include breaking changes or upgrade notes. Each required change category must contain at least one non-empty indented bullet. Goals and test results must be non-empty. If sub-bullets are provided for a checked `JIRA Story` item, each must contain a JIRA URL ending in an `EP-` key with five or six digits.

## Inputs and outputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `changelog-file` | Input | `CHANGELOG.md` | Changelog path relative to the repository root. |
| `new-tag` | Output | — | Newly created version tag, such as `v1.2.3`; empty when no release was created. |

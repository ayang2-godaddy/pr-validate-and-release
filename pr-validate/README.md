# PR Validation and Release

A composite GitHub Action that validates pull request descriptions and, when a valid PR is merged into `main` or `master`, creates semantic-version Git tags, and updates the CHANGELOG.md in a `changelog` branch.

## Inputs and outputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `changelog-file` | Input | `CHANGELOG.md` | Changelog path relative to the repository root. |
| `new-tag` | Output | — | Newly created version tag, such as `v1.2.3`; empty when no release was created. |

## How this actions works

### Validation rules

- The PR title must contain at least 4 words.
- The PR must not be a draft.
- A PR from the `changelog` branch cannot be merged into main or master.
- Exactly one supported version bump must be checked: `major`, `minor`, or `patch`.

#### Major bumps

- Require at least one bullet under `Breaking Changes`.
- Require at least one bullet under `Upgrading`.
- Require a non-empty `Description of Changes` section.

#### Minor and patch bumps

- Require at least one bullet under `Non-Breaking Changes`.
- Must not contain bullets under `Breaking Changes` or `Upgrading`.

#### Required sections

- `Goals` must not be empty.
- `Test Results` must not be empty.

#### Optional sections

- If JIRA Story is checked, each sub-bullet must be a valid URL ending in an EP key with five or six digits, for example EP-12345.
- If Dependent PRs are listed, each must be a valid GitHub pull request URL and the PR must already be merged.
- HTML comments in the PR description are ignored. Section names are case-insensitive and headings may use ### or ####.

### Release behavior

- Releases are created only for merged PRs targeting main or master.
- The latest `vMAJOR.MINOR.PATCH` tag is used as the baseline; with no existing tag, the baseline is `0.0.0`.
- A bump increments the selected version component:
  - major: `v1.2.3 → v2.0.0`
  - minor: `v1.2.3 → v1.3.0`
  - patch: `v1.2.3 → v1.2.4`
- If the merge introduces no changes since the latest tag, no tag is created.
- The action creates the full semantic-version tag and moves the corresponding major tag, such as v1.
- The changelog entry is committed to the changelog branch using CHANGELOG.md or the configured changelog-file.
- The changelog entry is composed from the bumped version, and the checked `Non-Breaking Changes`, `Breaking Changes`, and `Upgrading` bullets in the PR body.

## How to start using this action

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

## Set up the `changelog` branch

`CHANGELOG.md` is stored on a separate `changelog` branch, not on the default branch. Only the release workflow writes to it, so `main` contains only reviewed, PR-merged changes. This avoids automated commits on `main`, which can cause audit issues.

The branch name must be exactly `changelog`. Complete this setup before you use the action in a repo.

### 1. Create the branch from the file's history

Run these steps in a **fresh clone**. `git filter-repo` rewrites history, so don't run it in an existing working copy.

```shell
# 0. Install git-filter-repo (macOS shown; see the note below for other systems)
brew install git-filter-repo

# 1. Clone main into a new directory
git clone --single-branch --branch main git@github.com:ORG/REPO.git changelog-extract
cd changelog-extract

# 2. Keep only CHANGELOG.md and its history
git filter-repo --path CHANGELOG.md

# 3. Check the result
git log --oneline | wc -l                 # number of commits that touched the file
ls                                        # should list only CHANGELOG.md
git log --oneline -- CHANGELOG.md | tail -3   # oldest commits (git log lists newest first)

# 4. Name the branch and re-add the remote (filter-repo removes it)
git branch -m main changelog
git remote add origin git@github.com:ORG/REPO.git

# 5. Confirm the branch doesn't exist yet, then push
git ls-remote --heads origin changelog    # should print nothing
git push origin changelog
```

**Notes**

- Install `git-filter-repo` with `pip install git-filter-repo` on Linux or Windows.
- If `CHANGELOG.md` was ever renamed, add `--path-rename OLD_NAME:CHANGELOG.md` in step 2. Otherwise, the older history is missing.
- The `changelog` branch has no shared history with `main`. Git treats the two as unrelated, so they can't be merged normally.

### 2. Remove CHANGELOG from the default branch

After you've verified the `changelog` branch, remove `CHANGELOG.md` from the default branch through a normal PR. 

### 3. Add branch protections to the `changelog` branch

Use a repository ruleset targeting only `changelog` branch:

- Go to Settings → Rules → Rulesets → New branch ruleset and set the target branch to `changelog`.
- In Branch Lifecycle, check "Restirct deletions" and "Block force pushes".

# Update Changelog

Updates `CHANGELOG.md` on the `changelog` branch for a merged pull request.

## Inputs

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `changelog-branch` | No | `changelog` | The git branch containing the changelog files. |
| `changelog-file` | No | `CHANGELOG.md` | Changelog path relative to the repository root. |
| `new-tag` | Yes | — | Release tag to add to the changelog, such as `v1.2.3`. |
| `non-breaking-changes` | No | — | JSON array of non-breaking changes. |
| `breaking-changes` | No | — | JSON array of breaking changes. |
| `upgrading` | No | — | JSON array of upgrading notes. |

## Behavior

- Runs only when the pull request is merged into `main` or `master`.
- Checks out the `changelog` branch.
- Reads or creates the configured changelog file.
- Prepends a release entry containing:
  - The new release tag.
  - Release date.
  - Non-breaking changes.
  - Breaking changes.
  - Upgrading notes.
- Add the changelog entry to the `entries` folder as a JSON file named after the pull request number, e.g. `entries/PR-123.json`. The JSON file contains the same information as the changelog entry,
  structured as follows:
  ```json
  {
    "tag": "v1.2.3",
    "date": "2026-12-17(Z)",
    "nonBreakingChanges": ["Added a new feature"],
    "breakingChanges": ["Changed an existing API"],
    "upgrading": ["Update configuration before deployment"]
  }
  ```
- Commits the changelog update and the new entry file, and pushes it to `changelog` branch.
- To ensure the CHANGELOG.md generation is idempotent and doesn't result in duplicates, the action:
  - Collects all the files `PR-*.json` into an array of JSON objects.
 - Sort the objects by semver (`.tag`), and emits a markdown entry for each object.
 - Writes the new markdown entries to `./CHANGELOG.md`, and appends `./entries/changelog.md` if it exists. 

## Changelog Format

```markdown
# Change Log

## `v1.2.3` (2026-12-17(Z))

### Non-Breaking Changes
- Added a new feature

### Breaking Changes
- Changed an existing API

### Upgrading
- Update configuration before deployment
```

## Usage

```yaml
- name: Update Changelog
  id: changelog
  uses: gdcorp-ecomm/epi-cd-github-actions/update-changelog@main
  with:
    changelog-branch: changelog
    changelog-file: CHANGELOG.md
    new-tag: ${{ steps.tag.outputs.new-tag }}
    non-breaking-changes: ${{ steps.pr-validate.outputs.non-breaking-changes }}
    breaking-changes: ${{ steps.pr-validate.outputs.breaking-changes }}
    upgrading: ${{ steps.pr-validate.outputs.upgrading }}
```

*Note*: 
- The optional `non-breaking-changes`, `breaking-changes` and `upgrading` inputs should be JSON arrays produced by `pr-validate` action, for example:

```json
["Added a new feature", "Improved logging"]
```
## Changelog Branch Setup

Before using this action:
1. Create a branch named exactly `changelog`.
1. Remove CHANGELOG.md from the default branch after the branch is verified.
1. Protect the changelog branch from force pushes and deletions.
1. Grant the consuming workflow permission to write repository contents.

Here are the detailed steps to set up the changelog branch:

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

**Notes**
- The action updates only the changelog branch.
- The changelog file must be accessible on the changelog branch.

## Permissions

The consuming workflow requires:

```yaml
permissions:
  contents: write
```
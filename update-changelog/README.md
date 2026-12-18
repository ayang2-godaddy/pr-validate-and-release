# Update Changelog

Updates `CHANGELOG.md` on the `changelog` branch for a merged pull request.

## Inputs

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `ref` | Yes | — | Git ref used to check out the repository. |
| `changelog-file` | No | `CHANGELOG.md` | Changelog path relative to the repository root. |
| `new-tag` | Yes | — | Release tag to add to the changelog, such as `v1.2.3`. |
| `non-breaking-changes` | No | — | JSON array of non-breaking changes. |
| `breaking-changes` | No | — | JSON array of breaking changes. |
| `upgrading` | No | — | JSON array of upgrading notes. |

## Behavior

- Runs only when the pull request is merged into `main` or `master`.
- Checks out the repository ref and fetches the `changelog` branch.
- Reads or creates the configured changelog file.
- Prepends a release entry containing:
  - The new release tag.
  - Release date.
  - Non-breaking changes.
  - Breaking changes.
  - Upgrading notes.
- Add the changelog entry to the `entries` folder as a JSON file named after the release tag, e.g. `entries/v1.2.3.json`. The JSON file contains the same information as the changelog entry,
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
- Commits the changelog update and pushes it to `changelog`.
- Returns to the original checkout commit after the update.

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
    ref: ${{ github.base_ref }}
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
1. Create a branch named exactly changelog.
1. Remove CHANGELOG.md from the default branch after the branch is verified.
1. Protect the changelog branch from force pushes and deletions.
1. Grant the consuming workflow permission to write repository contents.

*Notes:*
- The action updates only the changelog branch.
- The changelog file must be accessible on the changelog branch.

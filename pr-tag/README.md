# PR Tag

Creates semantic-version tags for merged pull requests targeting `main` or `master`.

## Inputs

| Name | Required | Description |
| --- | --- | --- |
| `ref` | Yes | Git ref used to check out the repository. |
| `bump-at` | Yes | Version component to bump: `major`, `minor`, or `patch`. |

## Outputs

| Name | Description |
| --- | --- |
| `latest-version` | Latest semantic version found, without the `v` prefix. |
| `new-version` | Calculated semantic version, without the `v` prefix. |
| `new-tag` | Full release tag, including the `v` prefix. |

## Behavior

- Runs only when the pull request is merged into `main` or `master`.
- Uses the latest `vMAJOR.MINOR.PATCH` tag as the baseline.
- Uses `0.0.0` when no semantic-version tag exists.
- Compares the merge commit with the latest tag. If there are no changes, no release is created.
- Creates:
  - One full semantic-version tag, such as `v1.2.4`.
  - One moving major tag, such as `v1`.

Version bump behavior:

| `bump-at` | Example |
| --- | --- |
| `major` | `v1.2.3` → `v2.0.0` |
| `minor` | `v1.2.3` → `v1.3.0` |
| `patch` | `v1.2.3` → `v1.2.4` |

## Usage

```yaml
- name: Create release tags
  id: tag
  uses: gdcorp-ecomm/epi-cd-github-actions/pr-tag@main
  with:
    ref: ${{ github.event.pull_request.merge_commit_sha }}
    bump-at: ${{ steps.pr-validate.outputs.bump-at }}
```

## Outputs Example

```yaml
- name: Show release tag
  if: steps.tag.outputs.latest-version != steps.tag.outputs.new-version
  run: echo "Created ${{ steps.tag.outputs.new-tag }}"
```

## Permissions

The consuming workflow requires:

```yaml
permissions:
  contents: write
```
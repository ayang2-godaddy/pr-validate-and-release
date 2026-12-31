# PR Tag

The action will look for the latest semantic-version tag and then apply the `bump-at` to the latest version found in the tags. 

## Inputs

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `sha` | Yes | - | Git commit SHA to check out for the PR. |
| `bump-at` | Yes | - | Version component to bump: `major`, `minor`, `patch`, or `none`. |
| `months-ago` | No | 3 | The number of months that the deepon git-fetch goes back to. |

## Outputs

| Name | Description |
| --- | --- |
| `latest-tag` | Latest semantic version found, with the `v` prefix. e.g. `v1.2.3` |
| `new-version` | The new version calculated, e.g. `2.0.0`. |
| `new-tag` | The new tag calculated, e.g. `v2.0.0`. |
| `major-tag` | The major versioned tag, with the `v` prefix, e.g. `v3`. |

## Behavior

- This action checks out and fetches tags going back 3 months by default.  
- After fetch, the latest `vMAJOR.MINOR.PATCH` tag is searched for and used as `latest-tag`.
- If no semantic-version tag exists, the action fails.
- If the `latest-tag` is applied to the same commit as the `sha` commit, then there are no changes, we will skip bumping version. 
- Supported `bump-at` values are `major`, `minor`, `patch`, and `none`.
  - For pull requests, use `major`, `minor`, or `patch`; `pr-validate` rejects `none`.
  - For non-PR builds, `none` leaves the latest version unchanged and creates or moves no tags.
  - Any unsupported value fails the action.


Version bump behavior:

| `bump-at` | `latest-tag` | `new-tag` |
| --- | --- | --- |
| `major` | `v1.2.3` | `v2.0.0` |
| `minor` | `v1.2.3` | `v1.3.0` |
| `patch` | `v1.2.3` | `v1.2.4` |

## Usage

```yaml
- name: Calculate tags
  id: tag
  uses: gdcorp-ecomm/epi-cd-github-actions/calculate-tag@main
  with:
    sha: ${{ github.event.pull_request.merge_commit_sha }}
    bump-at: ${{ steps.pr-validate.outputs.bump-at }}
    months-ago: 6
```

## Outputs Example

```yaml
- name: Show tags
  run: |
    echo "Found latest tag: ${{ steps.tag.outputs.latest-tag }}"
    echo "Calculated new version: ${{ steps.tag.outputs.new-version }}"
    echo "Calculated new tag: ${{ steps.tag.outputs.new-tag }}"
    echo "Calculated major tag: ${{ steps.tag.outputs.major-tag }}"
```

## Permissions

The consuming workflow requires:

```yaml
permissions:
  contents: read
```
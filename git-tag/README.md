# Git Tag

Check and apply semantic-version tags to a specified Git SHA.

## Inputs

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `sha` | Yes | - | Git commit SHA to check out. Used as the tag target unless this is a merged pull request, in which case the merge commit is tagged. |
| `new-tag` | Yes | - | The new tag of format: `v${new-version}`, e.g. `v1.2.3` |
| `major-tag` | No | - | The major version tag, with the `v` prefix, e.g. `v3` |

## Behavior

- Creates and pushes the following Git tags:
  - One semantic-version tag, such as `v1.2.4`.
  - An optional moving major tag, such as `v1`, when `major-tag` is provided.
- Tag target:
  - For merged pull request events, the pull request’s merge commit SHA.
  - For all other events, the SHA supplied through `sha`.
- Sets the tag comment to the pull request title for pull request events, otherwise use the tag itself as the comment.

## Usage

```yaml
- name: Apply tags
  id: tag
  uses: gdcorp-ecomm/epi-cd-github-actions/git-tag@main
  with:
    sha: ${{ github.event.pull_request.merge_commit_sha }}
    new-tag: v1.2.4
    major-tag: v1  ## Optional
```

## Permissions

The consuming workflow requires:

```yaml
permissions:
  contents: write
```
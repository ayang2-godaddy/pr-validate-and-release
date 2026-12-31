# PR Validate

Validates pull request titles and pull request descriptions.

## Outputs

| Name | Description |
| --- | --- |
| `bump-at` | Selected version bump: `major`, `minor`, or `patch`. |
| `non-breaking-changes` | JSON array of non-breaking change bullets. |
| `breaking-changes` | JSON array of breaking change bullets. |
| `upgrading` | JSON array of upgrading notes. |
| `errors` | JSON array of validation errors. |

## Usage

```yaml
- name: Validate PR
  id: pr-validate
  uses: gdcorp-ecomm/epi-cd-github-actions/pr-validate@main

- name: Show the selected bump
  run: echo "${{ steps.pr-validate.outputs.bump-at }}"
```

## Validation Rules

The action fails the step and adds PR check annotations when validation fails.

### Pull Request
- The pull request title must contain at least four words.
- The pull request must not be a draft.
- A pull request from the `changelog` branch cannot be merged into the default branch.

### Version Bump
Exactly one version bump must be selected:
- `major`
- `minor`
- `patch`

A major bump requires:
- At least one `Breaking Changes` bullet.
- At least one `Upgrading` bullet.

A minor or patch bump requires:
- At least one `Non-Breaking Changes` bullet.
- No `Breaking Changes` bullets.
- No `Upgrading` bullets.

The following sections must not be empty:
- `Goals`
- `Test Results`

Optional Sections
- HTML comments in the pull request description are ignored.
- Section names are case-insensitive.
- Headings may use `###` or `####`.
- If `JIRA` is listed, sub-bullet URLs must end in a Jira EP key containing five or six digits, such as `EP-12345`.
<!-- - If `Dependent PRs` are listed, each pull request URL must point to an already merged pull request. -->

## Pull Request Template

Please add .github/pull_request_template.md to your repository with the following content:

```markdown
### Version bump at:
- [ ] major
- [ ] minor
- [x] patch

### ChangeLogs:

#### Non-Breaking Changes:

#### Breaking Changes:

#### Upgrading:


### JIRA
- https://godaddy-corp.atlassian.net/browse/EP-XXXXX

### Dependent PRs:
- https://github.com/owner/repo/pull/XXX


### Goals (Why are you making the changes?)
<!-- Describe your motivating factors, and/or things you are trying to accomplish.
This helps reviewers understand whether the pull request is appropriate and will fix the problem you are seeking to solve. -->

### Description of Changes (optionally required by reviewers)
<!-- Describe what groups of files were changed, and summarize what you changed.
If you have a lot of files, but they have repetitive changes, describe the group of files by type of change to help reviewers quickly get through them.
Giving path prefixes is very helpful in locating lots of files to review with the same change.

Explain complicated or subtle changes that might be elicit questions from a reviewer or require more studying.
The key here is to present your work in a clear way to reduce the back-and-forth time of questions. -->

### Testing Results
<!-- Explanation of the tests, and how they validate the change.
Links or text output blocks from workflows and/or other processes that illustrate success.o
Upload screen captures to help reduce the time it takes to verify the tests. -->

```

## Workflow Events

This action can be used with pull request events such as:
- `opened`
- `edited`
- `reopened`
- `synchronize`
- `ready_for_review`
- `converted_to_draft`

## Permissions

<!-- Validation of dependent pull requests requires access to pull request metadata: -->

```yaml
permissions:
  contents: read
  pull-requests: read
```
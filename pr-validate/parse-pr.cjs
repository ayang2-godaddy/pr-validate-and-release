// Parse the PR body into a structured object
const parsePRBody = (body = '') => {
    const sections = body
        .replace(/<!-{1,2}[\s\S]*?-->/g, '')  // Strip HTML comments
        .split(/^#{3,4}\s+/m)  // Split by ### / #### headings
        .slice(1)   // Ignore the first empty section before the first heading
        .reduce((acc, block) => {
        const [title, ...lines] = block.split(/\r?\n/);  // Split heading from its content and turn the multi-line block into an array of lines
        const key = title.trimEnd().replace(/:$/, '').replace(/\s*\(optional\)$/i, '').toLowerCase().replace(/\s+/g, '_').replace(/[()]/g, '');  // Normalize heading to key
        acc[key] = lines.join('\n').trim(); // Join the lines back into a single string and trim whitespace
        return acc;
        }, {});

    // Parse checked (- [x] / - [X] / - [ ]) items and their indented sub-bullets
    const parseChecklist = (text = '') =>
    text
        .split(/^(?=- \[[xX ]\])/m)
        .reduce((acc, block) => {
        const [header, ...subLines] = block.split(/\r?\n/);
        // Only match checked boxes [x] or [X]
        const match = header.match(/^- \[([xX])\]\s*(.+?):?\s*$/);
        if (match) {
            acc[match[2].trim().toLowerCase()] = subLines
            .map((l) => l.replace(/^\s*-\s*/, '').trim())
            .filter(Boolean);
        }
        return acc;
        }, {});

  const bumpMap = parseChecklist(sections.version_bump_at);
  const changesMap = parseChecklist(sections.changes);
  const backgroundMap = parseChecklist(sections.background);
  const dependantPRs = parseChecklist(
    (backgroundMap['dependent prs'] || []).map((line) => `- ${line}`).join('\n')
  );

  return {
    bumpAt: Object.keys(bumpMap)[0] || null,
    bumpCount: Object.keys(bumpMap).length,
    nonBreakingChanges: changesMap['non-breaking changes'] || [],
    breakingChanges: changesMap['breaking changes'] || [],
    upgrading: changesMap['upgrade'] || changesMap['upgrading'] || [],
    jiraStory: backgroundMap['jira story'] || [],
    dependantPRs: Object.keys(dependantPRs),
    goals: sections.goals || '',
    description: sections.description || sections.description_of_changes || sections.description_of_pr || '',
    testResults: sections.test_results || '',
  };
};

async function isMerged(url, github) {
    const m = url.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/);
    if (!m) throw new Error(`Not a PR URL: ${url}`);
    const [, owner, repo, number] = m;

    const { data: pr } = await github.rest.pulls.get({
        owner,
        repo,
        pull_number: Number(number),
    });
    return pr.merged; // true only if merged
}

module.exports = async ({ context, core, github }) => {
    const title = context.payload.pull_request?.title || '';
    const body = context.payload.pull_request?.body || '';
    const sourceBranch = context.payload.pull_request?.head.ref || '';
    const defaultBranch = context.payload.repository.default_branch;
    const errors = [];
    const pr = parsePRBody(body);
    console.log('PR Summary pased result:', pr);

    // Block changelog branch to be merged back to main/master
    if (sourceBranch === 'changelog') {
        errors.push(`PRs from 'changelog' into '${defaultBranch}' are not allowed.`);
    }
    // Validate PR title has at least 4 words
    const titleWords = title.trim().split(/\s+/).filter(Boolean);
    if (titleWords.length < 4) {
        errors.push(`PR title must contain at least 4 words (found ${titleWords.length}: "${title.trim()}").`);
    }
    if (context.payload.pull_request?.draft) {
        errors.push("PR is still a Draft.");
    }

    if (pr.bumpCount !== 1) {
        errors.push(`You can only bump one version at a time. The current PR has ${pr.bumpCount} bump options.`);
    }

    // Cross validation of changes, description and bump type
    if (pr.bumpAt == 'major') {
        if (!pr.breakingChanges.length) {errors.push('Major version bumps require Breaking changes.');}
        if (!pr.upgrading.length) {errors.push('Major version bumps require Upgrading notes.');}
        if (!pr.description) {errors.push('Major version bumps require Description of Changes.');}
    }
    if (pr.bumpAt == 'minor' || pr.bumpAt == 'patch') {
        if (pr.breakingChanges.length || pr.upgrading.length) {
            errors.push(`${pr.bumpAt} version bumps cannot have Breaking changes or Upgrading notes.`);
        }
        if (!pr.nonBreakingChanges.length) {
            errors.push(`${pr.bumpAt} version bumps shall have Non-breaking changes.`);
        }
    }

    if (!pr.goals) errors.push('"Goals" cannot be empty.');
    if (!pr.testResults) errors.push('"Test Results" cannot be empty.');
    if (pr.jiraStory.length) {
        for (const jira of pr.jiraStory) {
            const jiraMatch = jira.match(/JIRA Story:\s*(https?:\/\/\S+\/EP-\d{5,6})\b/i);
            if (!jiraMatch) errors.push('"JIRA Story" is invalid.');
        }
    }

    for (const dependantPR of pr.dependantPRs) {
        if (!(await isMerged(dependantPR, github))) {
            errors.push(`Dependant PR ${dependantPR} is not merged yet.`)
        }
    }

    if (errors.length > 0) {
        // 1. Emit each error as a PR Check Annotation (shows directly on the PR Checks tab)
        for (const err of errors) {
            core.error(err, { title: 'PR Description Validation' });
        }

        // 2. Write a clean Markdown summary table/list to the Job Summary UI
        await core.summary
            .addHeading('❌ PR Validation Failed', 3)
            .addList(errors)
            .write();

        // 3. Fail the step so the PR check turns red
        core.setFailed(`PR validation failed:\n- ${errors.join('\n- ')}`);
    }
    core.setOutput('bumpAt', pr.bumpAt);
    core.setOutput('nonBreakingChanges', JSON.stringify(pr.nonBreakingChanges));
    core.setOutput('breakingChanges', JSON.stringify(pr.breakingChanges));
    core.setOutput('upgrading', JSON.stringify(pr.upgrading));
    core.setOutput('errors', JSON.stringify(errors));
};


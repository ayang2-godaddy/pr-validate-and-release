// Parse the PR body into a structured object
const parsePRBody = (body = '') => {
    const sections = body
        .replace(/<!-{1,2}[\s\S]*?-->/g, '')  // Strip HTML comments
        .split(/^#{3,4}\s+/m)  // Split by ### / #### headings
        .slice(1)   // Ignore the first empty section before the first heading
        .reduce((acc, block) => {
        const [title, ...lines] = block.split(/\r?\n/);  // Split heading from its content and turn the multi-line block into an array of lines
        const key = title.trimEnd().replace(/:$/, '').replace(/\s*\(optional\)$/i, '').toLowerCase().replace(/[\s-]+/g, '_').replace(/[()]/g, '');  // Normalize heading to key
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

    // Pase section bodies as list items.
    const parseItems = (text = '') =>
        text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .map((line) => line.replace(/^[-*+]\s+/, '').replace(/^\[[ xX]\]\s*/, '').trim())
            .filter(Boolean);  // `filter(Bolean)` removes blank lines after trimming.

    // Parse section bodies, ignoring the Placeholders
    const isTemplatePlaceholder = (value) => /\bX{3,}\b/i.test(value);
    const parseReferences = (text = '') =>
        parseItems(text).filter((item) => !isTemplatePlaceholder(item));

  const bumpMap = parseChecklist(sections.version_bump_at);

  return {
    bumpAt: Object.keys(bumpMap)[0] || null,
    bumpCount: Object.keys(bumpMap).length,
    nonBreakingChanges: parseItems(sections.non_breaking_changes) || [],
    breakingChanges: parseItems(sections.breaking_changes) || [],
    upgrading: parseItems(sections.upgrading) || [],
    jira: parseReferences(sections.jira),
    dependantPRs: parseReferences(sections.dependent_prs),
    goals: Object.entries(sections).find(([key]) => /^goals?(?:_|$)/.test(key))?.[1] || '',
    description: Object.entries(sections).find(([key]) => /^description(?:_|$)/.test(key))?.[1] || '',
    testResults: sections.test_results || sections.testing_results || '',
  };
};

async function isMerged(url, github) {
    const m = url.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:\/|[?#]|$)/);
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
    console.log('PR Summary parsed result:', pr);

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
 
    // Cross validation of changes, description and bump type
    if (pr.bumpCount !== 1) {
        errors.push(`You can only bump one version at a time. The current PR has ${pr.bumpCount} bump options.`);
    } else if (pr.bumpAt === 'major') {
        if (!pr.breakingChanges.length) {errors.push('Major version bumps require Breaking changes.');}
        if (!pr.upgrading.length) {errors.push('Major version bump requires Upgrading notes.');}
        // if (!pr.description) {errors.push('Major version bumps require Description of Changes.');}
    } else if (pr.bumpAt === 'minor' || pr.bumpAt === 'patch') {
        if (pr.breakingChanges.length || pr.upgrading.length) {
            errors.push(`${pr.bumpAt} version bump cannot have Breaking changes or Upgrading notes.`);
        }
        if (!pr.nonBreakingChanges.length) {
            errors.push(`${pr.bumpAt} version bump shall have Non-breaking changes.`);
        }
    } else {
        errors.push(`${pr.bumpAt} version bump is not allowed for a pull request.`);
    }

    if (!pr.goals) errors.push('"Goals" cannot be empty.');
    if (!pr.testResults) errors.push('"Test Results" cannot be empty.');
    if (pr.jira.length) {
        for (const jira of pr.jira) {
            const jiraMatch = jira.match(/^https?:\/\/\S+\/EP-\d{5,6}\/?$/i);
            if (!jiraMatch) errors.push('"JIRA" is invalid.');
        }
    }

    //// Note: We temporarily comment out this, before we have a valid token to read pull request status across repos and orgs in github.
    // for (const dependantPR of pr.dependantPRs) {
    //     try {
    //         if (!(await isMerged(dependantPR, github))) {
    //             errors.push(`Dependant PR ${dependantPR} is not merged yet.`)
    //         }
    //     } catch (error) {
    //         const message = error instanceof Error ? error.message : String(error);
    //         errors.push(`Unable to validate dependent PR ${dependantPR}: ${message}`);
    //     }
    // }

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


const fs = require('fs');

function parseSemver(tag) {
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(tag);
  if (!match) throw new Error(`Invalid version tag: ${tag}`);
  return match.slice(1).map(BigInt);
}

function compareSemver(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

function renderList(title, items) {
  if (!items?.length) return '';
  return `### ${title}\n${items.map((item) => `- ${item}`).join('\n')}`;
}

module.exports = ({ tag, changelogFile, nonBreaking, breaking, upgrading, entryFile }) => {
  const date = `${new Date().toISOString().slice(0, 16).replace("T", " ")}(Z)`; // YYYY-MM-DD HH:mm(Z)
  const entriesDir = 'entries';
  const manualFile = `${entriesDir}/changelog.md`;  // The old changelog that team manually maintained before the automation.
  const newEntryPath = `${entriesDir}/${entryFile}`;

  // Avoid rewriting existing changelog entries
  if (fs.existsSync(newEntryPath)) {
    throw new Error(`Changelog entry already exists: ${newEntryPath}`);
  }

  // Save each new entry of changelog to a JSON file
  parseSemver(tag); // Validate tag before writing the new entry
  const newEntryObject = {
    tag,
    date,
    nonBreaking,
    breaking,
    upgrading,
  };

  fs.mkdirSync('entries', { recursive: true });  // Ensure the entries directory exists
  fs.writeFileSync(newEntryPath, JSON.stringify(newEntryObject, null, 2), 'utf8');

  // Generate the changelog from all PR entries
  const entries = fs.readdirSync(entriesDir)
    .filter((file) => /^PR-.*\.json$/.test(file))
    .map((file) => {
      const entry = JSON.parse(fs.readFileSync(`${entriesDir}/${file}`, 'utf8'));
      return { ...entry, version: parseSemver(entry.tag) };
    })
    .sort((a, b) =>
      compareSemver(b.version, a.version) ||
      (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0),
    );

  const generated = [
      '# Change Log',
      ...entries.map((entry) => [
        `## \`${entry.tag}\` (${entry.date})`,
        renderList('Non-Breaking Changes', entry.nonBreaking ?? entry.nonBreakingChanges),
        renderList('Breaking Changes', entry.breaking ?? entry.breakingChanges),
        renderList('Upgrading', entry.upgrading),
      ].filter(Boolean).join('\n\n')),
    ].join('\n\n');
  
  const manualEntries = fs.existsSync(manualFile)
    ? fs.readFileSync(manualFile, 'utf8').trim()
    : '';

  fs.writeFileSync(
    changelogFile,
    [generated, manualEntries].filter(Boolean).join('\n\n') + '\n',
    'utf8',
  );
};

const fs = require('fs');

module.exports = ({ tag, changelogFile, nonBreaking, breaking, upgrading, entryFile }) => {
  const date = `${new Date().toISOString().slice(0, 16).replace("T", " ")}(Z)`; // YYYY-MM-DD HH:mm(Z)
  const sections = [];

  // Save every new entry to a JSON file for future reference (e.g., for generating release notes)
  const newEntryObject = {
    tag,
    date,
    nonBreaking,
    breaking,
    upgrading,
  };

  fs.mkdirSync('entries', { recursive: true });  // Ensure the entries directory exists
  fs.writeFileSync(`entries/${entryFile}`, JSON.stringify(newEntryObject, null, 2), 'utf8');

  if (nonBreaking?.length) {
    sections.push(`### Non-Breaking Changes\n${nonBreaking.map((i) => `- ${i}`).join('\n')}`);
  }
  if (breaking?.length) {
    sections.push(`### Breaking Changes\n${breaking.map((i) => `- ${i}`).join('\n')}`);
  }
  if (upgrading?.length) {
    sections.push(`### Upgrading\n${upgrading.map((i) => `- ${i}`).join('\n')}`);
  }

  const newEntry = `## \`${tag}\` (${date})\n${sections.join('\n\n')}`;
  const header = '# Change Log';

  let existingLogs = fs.readFileSync(changelogFile, 'utf8');
  // Strip existing "# Change Log" header if present so we can prepend cleanly at the top
  const body = existingLogs.replace(/^#\s*Change Log\s*/i, '').trim();
  // Compose ChangeLogs body with new section plus existing contents
  const updated = body ? `${header}\n\n${newEntry}\n\n${body}\n` : `${header}\n\n${newEntry}\n`;

  fs.writeFileSync(changelogFile, updated, 'utf8');
};

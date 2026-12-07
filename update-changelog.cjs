const fs = require('fs');

module.exports = ({ tag, changelogFile, nonBreaking, breaking, upgrading }) => {
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const sections = [];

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

  let existingLogs = fs.existsSync(changelogFile) ? fs.readFileSync(changelogFile, 'utf8') : '';

  // Strip existing "# Change Log" header if present so we can prepend cleanly at the top
  const body = existingLogs.replace(/^#\s*Change Log\s*/i, '').trim();
  // Compose ChangeLogs body with new section plus existing contents
  const updated = body ? `${header}\n\n${newEntry}\n\n${body}\n` : `${header}\n\n${newEntry}\n`;

  fs.writeFileSync(changelogFile, updated, 'utf8');
};

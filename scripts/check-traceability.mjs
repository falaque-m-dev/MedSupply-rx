import { existsSync, readFileSync } from 'node:fs';

const rows = readFileSync('docs/TRACEABILITY.md', 'utf8')
  .split('\n')
  .filter((l) => /^\| REQ-\d+/.test(l));

if (rows.length === 0) {
  console.error('No REQ rows found in docs/TRACEABILITY.md');
  process.exit(1);
}

const problems = [];
for (const row of rows) {
  const id = row.match(/REQ-\d+/)[0];
  const paths = [...row.matchAll(/`([^`]+\.(?:ts|tsx|mjs|md))`/g)].map((m) => m[1]);
  if (!paths.some((p) => /tests?\/|e2e\//.test(p))) problems.push(`${id}: no test file listed`);
  for (const p of paths) if (!existsSync(p)) problems.push(`${id}: missing file ${p}`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`check:trace OK (${rows.length} requirements, all paths exist)`);

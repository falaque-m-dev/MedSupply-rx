import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAX_LINES = 300;
const EXEMPT = [/(^|\/)tests?\//, /^e2e\//, /^server\/engine\/seed\//, /^shared\/types\.ts$/, /^src\/utils\/geo\/hyderabadData\.ts$/, /^src\/i18n\//];

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.(ts|tsx)$/.test(f) && !EXEMPT.some((re) => re.test(f)));

const offenders = files
  .map((f) => [f, readFileSync(f, 'utf8').trimEnd().split('\n').length])
  .filter(([, n]) => n > MAX_LINES)
  .sort((a, b) => b[1] - a[1]);

if (offenders.length) {
  console.error(`Files over ${MAX_LINES} lines:`);
  for (const [f, n] of offenders) console.error(`  ${n}  ${f}`);
  process.exit(1);
}
console.log(`check:limits OK (${files.length} files <= ${MAX_LINES} lines)`);

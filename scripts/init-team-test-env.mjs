// Generate per-installation credentials for the isolated loopback test only.
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const hex = (n) => randomBytes(n).toString('hex');
const password = `LocalTest-${hex(16)}`;
const lines = [
  '# Local fixtures only; never use for deployment.',
  'TEAM_LOCAL_TEST=1',
  `TEAM_TEST_DB_PASSWORD=${hex(16)}`,
  `TEAM_TEST_ADMIN_PASSWORD=${password}`,
  `TEAM_TEST_S3_ACCESS=${hex(10)}`,
  `TEAM_TEST_S3_SECRET=${hex(24)}`,
  'TEST_ADMIN_EMAIL=admin@local.test',
  `TEST_ADMIN_PASSWORD=${password}`,
  'TEST_URL=http://127.0.0.1:4400',
  'TEST_ORIGIN=http://127.0.0.1:3100',
  '',
];
try {
  writeFileSync('.env.team-test.local', lines.join('\n'), { flag: 'wx', mode: 0o600 });
  console.log('Created local test credentials. Read TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD in .env.team-test.local.');
} catch (error) {
  if (error?.code !== 'EEXIST') throw error;
  console.log('Existing local test credentials preserved.');
}

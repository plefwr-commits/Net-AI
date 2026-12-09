// Checks the GitHub Pages build in dist-pages before it is published.
//
//   EXPO_PUBLIC_SUPABASE_URL=... node scripts/ship/check-pages.ts [dir]

import { checkPagesBuild } from './pages.ts';

const dir = process.argv[2] ?? 'dist-pages';
const problems = checkPagesBuild(dir, process.env.EXPO_WEB_BASE_URL ?? '/Net-AI', process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
if (problems.length > 0) {
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(`${dir} is ready to publish.`);

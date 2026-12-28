// Builds the web export for the local test server, then runs the live smoke test on it.
const { execSync } = require('node:child_process');
const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
run('npx expo export -p web', { EXPO_PUBLIC_API_URL: 'http://localhost:8178', EXPO_PUBLIC_DESIGN_PREVIEW: '' });
run('node scripts/live-smoke.cjs');

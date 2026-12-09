import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const auth = src('../lib/neon.js'), actions = src('../app/actions.js');
const login = src('../app/auth/sign-in/actions.js');
const home = src('../app/page.jsx'), settings = src('../.env.example');
const pkg = JSON.parse(src('../package.json'));
const tests = [
 ['official Neon Auth SDK', () => { assert.ok(pkg.dependencies['@neon/auth']); assert.match(auth,/from '@neon\/auth\/next\/server'/); }],
 ['Neon Postgres server-only', () => { assert.match(auth,/server-only/); assert.match(auth,/neon\(process\.env\.DATABASE_URL\)/); }],
 ['administrator ID checked', () => assert.match(auth,/user\.id !== id/)],
 ['privileged actions require admin', () => assert.ok((actions.match(/await requireAdmin\(\)/g)||[]).length>=3)],
 ['parameterized SQL', () => { assert.match(actions,/sql`INSERT INTO/); assert.match(actions,/\$\{user\.id\}/); }],
 ['disabled paid API', () => { assert.match(settings,/DEVHQ_API_MODE_ENABLED=false/); assert.match(home,/Mode 2 API billing is OFF/); }],
 ['no Supabase dependencies', () => assert.ok(!Object.keys(pkg.dependencies).some(x=>x.includes('supabase')))],
 ['Neon configuration documented', () => assert.match(src('../neon.ts'),/from '@neon\/config\/v1'/)],
 ['private one-time-code sign-in', () => { assert.match(login,/auth\.emailOtp\.sendVerificationOtp/); assert.match(login,/auth\.signIn\.emailOtp/); assert.match(login,/email !== ADMIN_EMAIL/); }],
 ['availability mutations require admin', () => {
   assert.match(src('../app/availability/actions.js'),/await requireAdmin\(\)/);
   assert.match(src('../app/availability/page.jsx'),/await requireAdmin\(\)/);
   assert.match(settings,/DEVHQ_AVAILABILITY_WRITES=0/);
 }],
 ['no password collection on sign-in', () => assert.doesNotMatch(src('../app/auth/sign-in/page.jsx'),/type="password"/)]
];
let failed=0;for(const [name,fn] of tests){try{fn();console.log('PASS',name)}catch(e){failed++;console.error('FAIL',name,e.message)}}
console.log(`${tests.length-failed}/${tests.length} static checks passed`);
if(failed)process.exitCode=1;

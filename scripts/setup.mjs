import { copyFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = process.cwd();
const envExample = resolve(root, '.env.example');
const targets = [
  resolve(root, '.env'),
  resolve(root, 'apps/web/.env.local'),
  resolve(root, 'apps/mobile/.env'),
];

for (const target of targets) {
  if (!existsSync(target) && existsSync(envExample)) {
    copyFileSync(envExample, target);
    console.log(`Created ${target} from .env.example`);
  }
}

console.log('Building @reps/shared...');
execSync('npm run build --workspace=@reps/shared', { stdio: 'inherit' });
console.log('Setup complete. Edit .env with your Supabase URL and Anon Key, then run `npm run web` or `npm run mobile`.');

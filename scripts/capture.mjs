import { existsSync, mkdirSync, rmdirSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { captureDate,finish } from './capture-guard.mjs';
const end = captureDate(process.argv.slice(2));
const base = resolve(process.env.ONDO_CAPTURE_DIR || 'captures');
const dest = join(base,end), stage=dest+'.staging';
if (existsSync(dest)) throw Error('Immutable capture already exists');
mkdirSync(stage,{recursive:true,mode:0o700});
mkdirSync(dest+'.lock');
try {
  const env={...process.env,ONDO_END:end,ONDO_STAGE:stage};
  for (const script of ['backfill-context.mjs','backfill-issuance.mjs'])
    execFileSync(process.execPath,[fileURLToPath(new URL(script,import.meta.url))],{env,stdio:'inherit'});
  finish(stage,dest,end);
  console.log('Candidate saved for review',dest);
} finally { rmdirSync(dest+'.lock'); }

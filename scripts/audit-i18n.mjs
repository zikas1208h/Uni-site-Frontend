import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../src');

const enMod = await import(pathToFileURL(path.join(SRC_ROOT, 'i18n/en.js')).href);
const arMod = await import(pathToFileURL(path.join(SRC_ROOT, 'i18n/ar.js')).href);
const en = enMod.default;
const ar = arMod.default;

const flatten = (obj, prefix = '', out = new Map()) => {
  for (const [k, v] of Object.entries(obj || {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out.set(key, Array.isArray(v) ? v.join('\n') : String(v));
  }
  return out;
};

const enMap = flatten(en);
const arMap = flatten(ar);

const onlyEn = [...enMap.keys()].filter((k) => !arMap.has(k));
const onlyAr = [...arMap.keys()].filter((k) => !enMap.has(k));

const walk = (dir) => {
  let res = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) res = res.concat(walk(full));
    else if (/\.(js|jsx)$/.test(e.name) && !e.name.endsWith('.test.js')) res.push(full);
  }
  return res;
};

const files = walk(SRC_ROOT);
const keyRefRe = /\bt\(\s*['"]([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)['"]/g;
const missingEn = {};
const missingAr = {};

for (const f of files) {
  const rel = path.relative(SRC_ROOT, f);
  const src = fs.readFileSync(f, 'utf8');
  let m;
  while ((m = keyRefRe.exec(src)) !== null) {
    const k = m[1];
    if (!enMap.has(k)) (missingEn[k] ||= []).push(rel);
    if (!arMap.has(k)) (missingAr[k] ||= []).push(rel);
  }
}

const phRe = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
const phMismatch = [];
for (const [k, ev] of enMap) {
  const av = arMap.get(k);
  if (av === undefined) continue;
  const eSet = [...ev.matchAll(phRe)].map((x) => x[1]).sort();
  const aSet = [...av.matchAll(phRe)].map((x) => x[1]).sort();
  if (JSON.stringify(eSet) !== JSON.stringify(aSet)) {
    phMismatch.push({ k, eSet, aSet });
  }
}

console.log('Total EN leaf keys:', enMap.size);
console.log('Total AR leaf keys:', arMap.size);
console.log('Only in EN:', onlyEn.length, onlyEn);
console.log('Only in AR:', onlyAr.length, onlyAr);
console.log('Missing in EN referenced by code:', Object.keys(missingEn).length, missingEn);
console.log('Missing in AR referenced by code:', Object.keys(missingAr).length, missingAr);
console.log('Placeholder mismatches:', phMismatch.length, phMismatch);

if (
  onlyEn.length > 0 ||
  onlyAr.length > 0 ||
  Object.keys(missingEn).length > 0 ||
  Object.keys(missingAr).length > 0 ||
  phMismatch.length > 0
) {
  process.exit(1);
}

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { staticMap } from '../cloud/vercel-entry.mjs';

const root = process.cwd();

function listJsFiles(dir) {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listJsFiles(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) files.push(full);
  }
  return files;
}

// 1. Verificar existencia de todos los assets mapeados para Vercel
for (const [route, [relPath]] of Object.entries(staticMap)) {
  const full = join(root, relPath);
  if (!existsSync(full)) {
    throw new Error(`Falta asset estático para ${route}: ${relPath}`);
  }
}

// 1b. Verificar que cada hoja en web/styles/ esté mapeada, sin @import, y referenciada desde web/index.html
const indexHtml = readFileSync(join(root, 'web/index.html'), 'utf8');
const styleFiles = readdirSync(join(root, 'web/styles'))
  .filter(f => f.endsWith('.css'))
  .sort();
if (styleFiles.length === 0) {
  throw new Error('No se encontraron hojas CSS en web/styles/.');
}
for (const file of styleFiles) {
  const route = `/styles/${file}`;
  if (!staticMap[route]) {
    throw new Error(`Hoja CSS sin mapear en cloud/vercel-entry.mjs: ${route}`);
  }
  if (!indexHtml.includes(`href="${route}"`)) {
    throw new Error(`Hoja CSS no cargada desde web/index.html: ${route}`);
  }
  const cssText = readFileSync(join(root, 'web/styles', file), 'utf8');
  if (/@import\b/i.test(cssText)) {
    throw new Error(`No se permite @import en ${route}; cárgalo desde web/index.html.`);
  }
}
for (const match of indexHtml.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)) {
  const href = match[1];
  if (!staticMap[href]) {
    throw new Error(`Hoja referenciada en web/index.html no está en staticMap: ${href}`);
  }
}

// 2. Verificar lecciones JSON y migraciones SQL
const lessons = JSON.parse(readFileSync(join(root, 'cloud/lessons.json'), 'utf8'));
if (!Array.isArray(lessons) || lessons.length === 0) {
  throw new Error('cloud/lessons.json debe contener un arreglo no vacío de lecciones.');
}

const migrations = readdirSync(join(root, 'drizzle')).filter(f => f.endsWith('.sql')).sort();
if (migrations.length === 0) {
  throw new Error('No se encontraron migraciones SQL en drizzle/.');
}

// 3. Validar sintaxis de todos los archivos JS/MJS del proyecto
const jsFiles = [
  ...listJsFiles(join(root, 'api')),
  ...listJsFiles(join(root, 'cloud')),
  ...listJsFiles(join(root, 'web')),
  ...listJsFiles(join(root, 'scripts'))
];

for (const file of jsFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

console.log(`Build verificado: ${Object.keys(staticMap).length} assets, ${lessons.length} lecciones, ${migrations.length} migración(es), ${jsFiles.length} módulos JS/MJS válidos.`);

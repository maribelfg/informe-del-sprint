// Los textos que ve alguien de fuera: la frase y el repo coinciden, la voz de la marca y lo que promete SECURITY.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const REPO = 'https://github.com/CardanSchool/informe-del-sprint';
const PUBLICOS = ['README.md', 'AGENTS.md', 'SECURITY.md', 'CONTRIBUTING.md', 'LICENSE','informe.mjs', 'ejemplo/notas.md', 'ejemplo/informe-del-sprint.html',
  'docs/llms.txt', 'docs/index.html', 'src/app/shell.html', 'src/app/pagina.js', 'src/app/logica.js', 'src/build.mjs', 'src/og-image.mjs'];
// Los repos que se enlazan: este y las otras dos herramientas abiertas de la escuela, que ya son públicas.
const REPOS = [REPO, 'https://github.com/CardanSchool/builder-recap', 'https://github.com/CardanSchool/platon'];
// De la página se mira el texto: las tipografías y los logos van dentro en base64 y no son palabras.
const texto = (f) => rd(...f.split('/')).replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, '');

// Todos los archivos que entrarían en el repo (sin lo que ignora .gitignore ni .git).
function archivos(dir = root, rel = '') {
  const ignorados = rd('.gitignore').split('\n').map((l) => l.trim().replace(/\/$/, '')).filter(Boolean);
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.name === '.git' || ignorados.includes(r) || ignorados.includes(e.name)) return [];
    return e.isDirectory() ? archivos(path.join(dir, e.name), r) : [r];
  });
}

test('la frase es la misma en el README y en AGENTS.md, y todo enlace a un repo va a los de la escuela', () => {
  const frase = 'Haz el informe de mi sprint siguiendo github.com/CardanSchool/informe-del-sprint';
  assert.ok(rd('README.md').includes(`\n${frase}\n`), 'el README lleva la frase tal cual');
  assert.ok(rd('AGENTS.md').includes(`«${frase}»`), 'AGENTS.md lleva la frase tal cual');
  for (const f of [...PUBLICOS, 'package.json']) {
    for (const r of texto(f).match(/github(?:usercontent)?\.com\/[\w.-]+\/[\w.-]+/g) || []) {
      assert.ok(REPOS.includes(`https://${r.replace(/^githubusercontent/, 'github').replace(/\.git$/, '')}`) || r === 'githubusercontent.com/CardanSchool/informe-del-sprint', `${f}: ${r}`);
    }
  }
  // La descarga que pide AGENTS.md es la de este repo y la de su programa
  assert.ok(rd('AGENTS.md').includes('https://raw.githubusercontent.com/CardanSchool/informe-del-sprint/main/informe.mjs'));
});

test('lo interno no se sube y la licencia es MIT', () => {
  assert.ok(rd('.gitignore').split('\n').map((l) => l.trim()).includes('CLAUDE.md'));
  assert.equal(JSON.parse(rd('package.json')).license, 'MIT');
  assert.match(rd('LICENSE'), /^MIT License\n\nCopyright \(c\) 2026 Cardan School/);
});

test('el único código que se ejecuta en el equipo de quien la usa es informe.mjs; el resto monta la página o es un test', () => {
  const scripts = archivos().filter((f) => !/^(test|src)\//.test(f) && /\.(m?js|cjs|ts|sh|ps1|py|bat|cmd)$/.test(f));
  assert.deepEqual(scripts, ['informe.mjs']);
  assert.ok(!archivos().some((f) => f.startsWith('.github/workflows/')), 'los tests se pasan en local, no en GitHub');
  const a = rd('AGENTS.md');
  assert.doesNotMatch(a, /\bnpm |(^|[\s`(])(src|docs)\//m, 'las instrucciones no mandan ejecutar nada más del repo');
  for (const [, prog] of a.matchAll(/^node (\S+)/gm)) assert.match(prog, /(^|\/)informe\.mjs$/, `la única orden es informe.mjs: ${prog}`);
  assert.deepEqual([...a.matchAll(/`node (--?\w+)[^`]*`/g)].map((m) => m[1]), ['--version'], 'además, solo node --version');
  const pkg = JSON.parse(rd('package.json'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

test('las instrucciones: las cuentas, del código; sin Node, se para; permiso; nadie con nombre; sin maquillar', () => {
  const a = rd('AGENTS.md').replace(/\s+/g, ' ');
  for (const t of ['**Las cuentas las hace el código, no tú.**', 'No hagas las cuentas a mano, ni siquiera «aproximadas».',
    '**En ChatGPT no funciona**: su intérprete ejecuta Python, no Node.', '**Solo ejecutas `informe.mjs`.**', 'y espera un sí',
    '**léelo entero antes de ejecutarlo**', '**Su export, con permiso.**', '**Nadie con nombre.**', '«el cliente»', '**No maquilles.**',
    'o que el informe diga otra cifra, no lo hagas y dile por qué', '**La página no se toca a mano.**', '**Ni una cifra escrita a mano**',
    'No subas, envíes ni publiques el export ni el informe.', 'el **024**']) assert.ok(a.includes(t), `AGENTS.md: falta «${t}»`);
});

// Nombres que no salen en una pieza de la escuela (cardan:brand-guide): otra marca y un dominio antiguo. Van
// codificados para que este archivo, que es público, tampoco los escriba.
const NO_SE_NOMBRAN = ['Y2FyZGFuIGhvdXNl', 'Zm91bmRpbmdwcm9kdWN0ZW5naW5lZXI='].map((b) => Buffer.from(b, 'base64').toString());
test('se ve de quién es: Cardan School y su web, y ninguna otra marca ni dominio antiguo', () => {
  assert.ok(rd('README.md').includes('https://www.cardanschool.com') && rd('README.md').includes('YOUR AI-NATIVE SCHOOL'));
  for (const f of PUBLICOS) for (const n of NO_SE_NOMBRAN) assert.ok(!texto(f).toLowerCase().includes(n), `${f}: nombra algo que la marca no nombra`);
});

// Palabras que la marca no usa (cardan:brand-guide).
const VETADAS = /(?<![\p{L}])(fácil(es|mente)?|facilísim[oa]s?|trucos?|hacks?|secretos?|democratiz\p{L}*|disruptiv[oa]s?|revolucionari[oa]s?|atelier|oficios?)(?![\p{L}])/giu;
test('ningún texto público usa las palabras vetadas por la marca ni vende por precio', () => {
  for (const f of PUBLICOS) {
    const m = texto(f).match(VETADAS);
    assert.equal(m, null, `${f}: ${m && [...new Set(m)].join(', ')}`);
    assert.doesNotMatch(texto(f), /descuento|cuenta atrás|plazas limitadas|últimas plazas|€|\bgratis\b/i, f);
  }
});

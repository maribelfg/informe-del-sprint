// Lo que leen buscadores, asistentes y redes: llms.txt, los datos estructurados y la imagen de los enlaces. Y los
// enlaces cruzados con el calendario de adviento y con las otras herramientas abiertas de la escuela.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage, llmsTxt, jsonLd, faq, OG, TITULO, DESCRIPCION, logica as L } from '../src/build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const f = (iso) => { const [a, m, d] = iso.split('-').map(Number); return { a, m, d }; };
// Ancho y alto de un PNG: están en la cabecera IHDR, sin decodificar nada.
const medidas = (...p) => { const b = fs.readFileSync(path.join(root, ...p)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const DIA = L.DIA;

test('docs/llms.txt está al día (si falla: npm run build) y cuenta qué es, la frase y la regla', () => {
  const txt = rd('docs', 'llms.txt');
  assert.equal(txt, llmsTxt());
  assert.ok(txt.startsWith('# El informe de tu sprint\n\n> El informe de tu sprint es una herramienta de código abierto (MIT) de Cardan School'));
  for (const t of [L.FRASE, L.REPO, L.PAGINA, `${L.PAGINA}${L.EJEMPLO}`, 'informe.mjs', 'Las cuentas las hace el programa, no la IA', 'Node 18',
    'En ChatGPT no funciona', 'no lee la columna de la persona asignada', 'No maquilla', 'Licencia: MIT', 'YOUR AI-NATIVE SCHOOL',
    '## Preguntas frecuentes', '## In English']) assert.ok(txt.includes(t), `llms.txt: falta «${t}»`);
});

test('título, descripción y dirección canónica', () => {
  const html = buildPage();
  assert.ok(html.includes(`<title>${TITULO}</title>`) && TITULO.length <= 70, `el título mide ${TITULO.length}`);
  assert.ok(html.includes(`<meta name="description" content="${DESCRIPCION}">`) && DESCRIPCION.length >= 110 && DESCRIPCION.length <= 200, `la descripción mide ${DESCRIPCION.length}`);
  assert.ok(html.includes(`<link rel="canonical" href="${L.PAGINA}">`) && html.includes(`<meta property="og:url" content="${L.PAGINA}">`));
  assert.equal(L.PAGINA, 'https://cardanschool.github.io/informe-del-sprint/');
  assert.ok(html.includes('<html lang="es">'));
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, 'un solo titular');
});

test('los datos estructurados: aplicación, código, organización y preguntas frecuentes', () => {
  const html = buildPage();
  const m = /<script type="application\/ld\+json">(.+?)<\/script>/s.exec(html);
  assert.ok(m, 'la página lleva JSON-LD');
  const ld = JSON.parse(m[1]);
  assert.deepEqual(ld, JSON.parse(JSON.stringify(jsonLd())));
  const de = (tipo) => ld['@graph'].find((n) => n['@type'] === tipo);
  for (const tipo of ['WebApplication', 'SoftwareSourceCode', 'Organization', 'FAQPage']) assert.ok(de(tipo), `falta ${tipo}`);
  assert.equal(de('WebApplication').url, L.PAGINA);
  assert.equal(de('WebApplication').image, OG.url);
  assert.equal(de('SoftwareSourceCode').codeRepository, L.REPO);
  assert.equal(de('SoftwareSourceCode').version, JSON.parse(rd('package.json')).version);
  assert.equal(de('Organization').name, 'Cardan School');
  assert.equal(de('Organization').url, L.WEB_ES);
  assert.equal(de('WebApplication').publisher['@id'], de('Organization')['@id']);
  const qs = faq();
  assert.ok(qs.length >= 5 && qs.length <= 8, `hay ${qs.length} preguntas y son de 5 a 8`);
  assert.deepEqual(de('FAQPage').mainEntity.map((q) => q.name), qs.map((q) => q.q));
  for (const { q, a } of qs) {
    assert.ok(/^¿.+\?$/.test(q) && a.length > 40 && !/\]\(|`|\*\*/.test(a), `respuesta en texto plano: ${q}`);
    assert.ok(html.includes(`<h3>${q}</h3>`), `la página no enseña «${q}»`);
  }
});

test('lo que dicen las preguntas frecuentes es lo que dicen AGENTS.md y el programa', () => {
  const a = rd('AGENTS.md').replace(/\s+/g, ' ').replace(/[`*]/g, ''), todo = faq().map((q) => `${q.q} ${q.a}`).join(' ');
  const programa = rd('informe.mjs');
  // Tal cual en los dos
  for (const t of ['Node 18 o superior', 'su intérprete ejecuta Python, no Node', 'con todas las columnas', 'el export trae varios sprints',
    'no lee la columna de quién tiene cada tarea', 'no usa internet']) {
    assert.ok(a.includes(t), `AGENTS.md ya no dice «${t}»`);
    assert.ok(todo.includes(t), `las preguntas frecuentes no dicen «${t}»`);
  }
  // Lo mismo, dicho al asistente y a la persona
  for (const [enAgents, enFaq] of [['no lo hagas y dile por qué', 'no lo hace y te dice por qué'], ['el informe va con su nombre', 'el informe va con tu nombre'],
    ['se cambia en su gestor, se vuelve a exportar y se rehace', 'se cambia en tu gestor, se vuelve a exportar y se rehace'],
    ['o que el informe diga otra cifra', 'o que el informe diga otra cifra'], ['Sin culpar', 'sin culpar a nadie'],
    ['lleva los títulos de las tareas tal como están en su gestor', 'lleva los títulos de las tareas tal como están en tu gestor'],
    ['antes de enviarla fuera del equipo', 'antes de enviar el informe fuera del equipo'], ['espera un sí', 'espera tu sí'],
    ['El código no pisa un archivo que ya exista', 'no lo pisa'], ['No hagas las cuentas a mano', 'no hace las cuentas a mano'],
    ['No lo subes a ningún sitio', 'no sube tu export a ningún sitio']]) {
    assert.ok(a.includes(enAgents), `AGENTS.md ya no dice «${enAgents}»`);
    assert.ok(todo.includes(enFaq), `las preguntas frecuentes no dicen «${enFaq}»`);
  }
  // Lo que hace el programa, dicho igual en las preguntas frecuentes
  assert.ok(programa.includes('El export dice cuándo se creó cada tarea, no cuándo entró en el sprint') && todo.includes('El export dice cuándo se creó cada tarea, no cuándo entró en el sprint'));
  assert.ok(programa.includes('Lo que ya estaba creado el primer día del sprint.') && todo.includes('Lo que ya estaba creado el primer día del sprint.'));
  assert.ok(programa.includes('no lo piso'));
  assert.ok(todo.includes(L.FRASE), 'la frase, tal cual');
  assert.doesNotMatch(todo, /gratis|descuento|oferta/i, 'no se vende por precio');
});

test('la imagen de los enlaces es horizontal, con sus medidas, su texto y su idioma', () => {
  const html = buildPage();
  for (const t of [`<meta property="og:image" content="${L.PAGINA}og.png">`, '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">', '<meta property="og:image:alt" content="', '<meta property="og:locale" content="es_ES">',
    `<meta name="twitter:image" content="${L.PAGINA}og.png">`, '<meta name="twitter:card" content="summary_large_image">']) assert.ok(html.includes(t), `falta ${t}`);
  assert.ok(!/<!--[A-Z_]+-->/.test(html), 'no queda ningún hueco sin rellenar');
  assert.deepEqual(medidas('docs', 'og.png'), [OG.ancho, OG.alto], 'docs/og.png: node src/og-image.mjs');
  assert.deepEqual(medidas('docs', 'img', 'repo.png'), [1280, 640], 'docs/img/repo.png: node src/og-image.mjs');
  assert.match(rd('src', 'og-image.mjs'), /import \{ calcular \} from '\.\.\/informe\.mjs'/, 'la imagen saca sus cifras del programa');
});

test(`el calendario de adviento: día ${DIA}, en una sola constante; la línea del pie y la del último mensaje cambian después del 25/12/2026`, () => {
  assert.equal(DIA, 14);
  const durante = L.lineaAdviento(f('2026-12-25')), despues = L.lineaAdviento(f('2026-12-26'));
  assert.equal(`${durante.texto}${durante.enlace}`, `Día ${DIA} del calendario de adviento de Cardan School: cada día, una herramienta nueva en www.cardanschool.com/adviento`);
  assert.equal(`${despues.texto}${despues.enlace}`, 'Forma parte del calendario de adviento 2026 de Cardan School');
  assert.ok(L.lineaAdviento(f('2026-12-16')).durante && !L.lineaAdviento(f('2027-01-15')).durante);
  const html = buildPage(), pie = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  assert.ok(pie.indexOf('Hecho con El informe de tu sprint') < pie.indexOf('id="adviento"'), 'la línea va debajo del crédito');
  assert.match(pie, new RegExp(`<p class="adviento" id="adviento"><a href="[^"]+">${L.ADVIENTO_DESPUES}</a>\\.</p>`), 'sin JavaScript queda el texto que no caduca');
  // El último mensaje (paso 7), una vez, y nunca dentro del informe ni de las notas
  const a = rd('AGENTS.md'), plano = a.replace(/\s+/g, ' ').replace(/\]\([^)]+\)/g, ']');
  assert.ok(plano.includes(`Hasta el 25 de diciembre de 2026: «El informe de tu sprint es el día ${DIA} del calendario de adviento de Cardan School: cada día, una herramienta nueva en [www.cardanschool.com/adviento]»`));
  assert.ok(plano.includes('Desde el 26 de diciembre de 2026: «El informe de tu sprint forma parte del calendario de adviento 2026 de Cardan School: [www.cardanschool.com/adviento]»'));
  assert.ok(plano.includes('nunca dentro del informe ni de las notas, y una sola vez'));
  const desde = a.indexOf('## 7. Último mensaje'), hasta = a.indexOf('## Lo que no debes hacer');
  assert.equal(a.match(/calendario de adviento/g).length, 2);
  assert.ok(a.indexOf('calendario de adviento') > desde && a.lastIndexOf('calendario de adviento') < hasta, 'solo en el último mensaje');
  for (const x of [rd('ejemplo', 'informe-del-sprint.html'), rd('ejemplo', 'notas.md'), rd('informe.mjs')]) assert.ok(!x.includes('adviento'), 'ni el informe ni el programa llevan la línea');
  // El número del día es el de la constante en todo lo que se publica
  for (const [donde, txt] of [['AGENTS.md', plano], ['README.md', rd('README.md').replace(/\s+/g, ' ')], ['docs/llms.txt', rd('docs', 'llms.txt')]]) {
    const dias = [...txt.matchAll(/(?:es el|[Dd]ía) (\d+)(?: del calendario|\.)/g)].map((m) => Number(m[1]));
    assert.ok(dias.length > 0 && dias.every((d) => d === DIA), `${donde}: el día del calendario no es el ${DIA} (${dias})`);
  }
});

test('los enlaces cruzados: el calendario, Builder Recap y Platón, y ningún otro repo', () => {
  const readme = rd('README.md'), llms = rd('docs', 'llms.txt'), ld = jsonLd()['@graph'];
  const mas = readme.slice(readme.indexOf('## Más herramientas de Cardan School'));
  assert.ok(readme.trimEnd().endsWith(mas.trimEnd()) && mas.length > 40, 'el README acaba con «Más herramientas de Cardan School»');
  for (const txt of [mas, llms]) assert.ok(txt.includes(L.BUILDER_RECAP) && txt.includes(L.PLATON) && txt.includes(L.ADVIENTO_VISIBLE) && txt.includes(L.ADVIENTO));
  assert.ok(mas.replace(/\s+/g, ' ').includes(`El informe de tu sprint es el día ${DIA}`));
  assert.ok(llms.includes(`día ${DIA} del calendario de adviento 2026 de Cardan School`));
  assert.ok(readme.includes(L.PAGINA), 'el README enlaza la página');
  assert.equal(ld.find((n) => n['@type'] === 'WebApplication').isPartOf.url, L.ADVIENTO);
  assert.deepEqual(ld.find((n) => n['@type'] === 'ItemList').itemListElement.map((i) => i.url), [L.REPO, L.BUILDER_RECAP, L.PLATON], 'solo herramientas que ya son públicas');
  assert.deepEqual(ld.find((n) => n['@type'] === 'WebApplication').sameAs, [L.REPO]);
  const todo = { 'README.md': readme, 'docs/llms.txt': llms, 'AGENTS.md': rd('AGENTS.md'), 'docs/index.html': buildPage() };
  for (const [nombre, txt] of Object.entries(todo)) {
    for (const r of txt.match(/github\.com\/[\w.-]+\/[\w.-]+/g) || []) assert.ok([L.REPO, L.BUILDER_RECAP, L.PLATON].includes(`https://${r}`), `${nombre} enlaza otro repo: ${r}`);
    for (const u of txt.match(/[\w.]*cardanschool\.com\/adviento/g) || []) assert.equal(u, L.ADVIENTO_VISIBLE, `${nombre}: el calendario, con www`);
  }
  for (const r of [L.BUILDER_RECAP, L.PLATON]) assert.ok(!rd('AGENTS.md').includes(r), 'AGENTS.md no enlaza otras herramientas');
});

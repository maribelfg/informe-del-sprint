// Los enlaces a la web de la escuela. Todo el que alguien puede pulsar dice de dónde viene (utm_source, utm_medium y
// utm_campaign) y va a /es o a /adviento, nunca a la raíz, que acaba en la versión en inglés. Las direcciones que
// solo identifican (canonical, og:url, datos estructurados) y llms.txt no llevan esa marca. Y el pie del informe va
// como texto, sin enlace: se reenvía dentro de la empresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage, llmsTxt, jsonLd, enLinea, logica as L } from '../src/build.mjs';
import { PIE } from '../informe.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const esWeb = (u) => /^(https?:\/\/)?([\w-]+\.)*cardanschool\.com(?![\w.-])/.test(u);
const validas = (medios) => medios.flatMap((m) => [L.conUtm(L.WEB_ES, m), L.conUtm(L.ADVIENTO, m), L.conUtm(L.TEMARIO_GIT, m)]);

// En un texto en Markdown: cada enlace a la web tiene que ser uno de los previstos para ese archivo, y fuera de los
// enlaces no puede quedar el dominio suelto (GitHub y muchos lectores lo convierten en un enlace sin marca).
function faltas(md, medios) {
  const out = [], re = /\[([^\]]*)\]\(([^)\s]+)\)/g;
  for (const [, , url] of md.matchAll(re)) if (esWeb(url) && !validas(medios).includes(url)) out.push(`enlace sin su marca de origen: ${url}`);
  const resto = md.replace(re, (todo, _t, url) => (esWeb(url) ? '' : todo));
  for (const m of resto.match(/\S*cardanschool\.com\S*/g) || []) out.push(`dirección fuera de un enlace: ${m}`);
  return out;
}

test('conUtm: añade la marca de origen, solo a /es y a /adviento, y solo con un medio conocido', () => {
  assert.equal(L.conUtm(L.WEB_ES, 'readme'), 'https://www.cardanschool.com/es?utm_source=informe-del-sprint&utm_medium=readme&utm_campaign=adviento-2026');
  assert.equal(L.conUtm(L.ADVIENTO, 'asistente'), 'https://www.cardanschool.com/adviento?utm_source=informe-del-sprint&utm_medium=asistente&utm_campaign=adviento-2026');
  assert.deepEqual(L.UTM_MEDIOS, ['readme', 'pagina', 'asistente']);
  assert.equal(L.UTM_ORIGEN, JSON.parse(rd('package.json')).name, 'el origen es el nombre del repo');
  assert.throws(() => L.conUtm(L.WEB_ES, 'informe'), /Medio desconocido/, 'el informe no lleva enlace');
  assert.throws(() => L.conUtm(L.WEB, 'readme'), /no con/, 'la raíz acaba en la versión en inglés');
});

test('el comprobador caza un enlace sin marca, con otro medio, a la raíz y una dirección suelta', () => {
  const bien = `[Cardan School](${L.conUtm(L.WEB_ES, 'readme')}) y [www.cardanschool.com/adviento](${L.conUtm(L.ADVIENTO, 'readme')})`;
  assert.deepEqual(faltas(bien, ['readme']), []);
  assert.equal(faltas('[Cardan School](https://www.cardanschool.com)', ['readme']).length, 1);
  assert.equal(faltas(bien, ['asistente']).length, 2, 'el medio es el del archivo');
  assert.equal(faltas('Más en www.cardanschool.com/adviento.', ['readme']).length, 1);
  assert.deepEqual(faltas('La página: https://cardanschool.github.io/informe-del-sprint/', ['readme']), [], 'la página de GitHub no es la web');
});

test('README, AGENTS.md, SECURITY.md y las notas de ejemplo: cada enlace a la web lleva la marca de su sitio', () => {
  const MEDIOS = { 'README.md': ['readme'], 'AGENTS.md': ['asistente'], 'SECURITY.md': ['readme'], 'ejemplo/notas.md': [] };
  for (const [f, m] of Object.entries(MEDIOS)) assert.deepEqual(faltas(rd(f), m), [], f);
  const urls = (f) => [...rd(f).matchAll(/\]\(([^)\s]+)\)/g)].map((x) => x[1]).filter(esWeb);
  assert.deepEqual([...new Set(urls('README.md'))].sort(), [L.conUtm(L.ADVIENTO, 'readme'), L.conUtm(L.WEB_ES, 'readme')]);
  assert.deepEqual(urls('AGENTS.md'), [L.conUtm(L.TEMARIO_GIT, 'asistente'), L.conUtm(L.ADVIENTO, 'asistente'), L.conUtm(L.ADVIENTO, 'asistente'), L.conUtm(L.TEMARIO_GIT, 'asistente')],
    'el temario al final del informe, la línea del calendario en las dos fechas y el temario en «Proponer una mejora»');
  assert.equal(L.conUtm(L.TEMARIO_GIT, 'asistente'), 'https://www.cardanschool.com/es/full-path-landing?utm_source=informe-del-sprint&utm_medium=asistente&utm_campaign=adviento-2026#temario', 'la marca va antes del ancla');
  assert.ok(rd('AGENTS.md').replace(/\s+/g, ' ').includes('Los enlaces van enteros, como están aquí'), 'el asistente no recorta los enlaces');
});

test('el informe: el pie, como texto, y ningún enlace a la web', () => {
  assert.equal(PIE, 'Hecho con El informe de tu sprint · Cardan School · www.cardanschool.com');
  for (const f of ['ejemplo/informe-del-sprint.html', 'docs/ejemplo.html']) {
    const html = rd(f);
    assert.ok(html.includes(PIE), `${f}: el pie`);
    assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter(esWeb), [], `${f}: sin enlaces a la web`);
    assert.doesNotMatch(html, /utm_/);
  }
  assert.doesNotMatch(rd('informe.mjs'), /utm_|https?:\/\/[\w.]*cardanschool\.com/, 'el programa no lleva la web');
});

test('la página: todo enlace a la web lleva la marca «pagina»', () => {
  const html = buildPage();
  const hrefs = [...html.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')).filter(esWeb);
  assert.equal(hrefs.length, 4, 'la cabecera (dos), el crédito y el calendario');
  for (const u of hrefs) assert.ok(validas(['pagina']).includes(u), `enlace sin su marca de origen: ${u}`);
  assert.equal(enLinea(`[x](${L.conUtm(L.WEB_ES, 'readme')})`), `<a href="${L.conUtm(L.WEB_ES, 'pagina').replace(/&/g, '&amp;')}">x</a>`, 'lo que viene del README pasa a decir que viene de la página');
  for (const f of ['src/app/shell.html', 'src/app/pagina.js']) assert.doesNotMatch(rd(f), /https?:\/\/[\w.]*cardanschool\.com/, `${f} escribe una dirección de la web a mano`);
  const fuera = html.replace(/<script type="application\/ld\+json">.+?<\/script>/s, '').match(/https?:\/\/www\.cardanschool\.com[^\s"'<>)`]*/g) || [];
  for (const u of fuera) assert.match(u.replace(/&amp;/g, '&'), /^https:\/\/www\.cardanschool\.com(\/(es|adviento)\?utm_source=.+)?$/, `dirección de la web sin marca en la página: ${u}`);
  assert.equal(fuera.filter((u) => u === L.WEB).length, 1, 'la raíz solo aparece una vez, como constante del código');
});

test('lo que identifica no lleva marca: canonical, og:url, imágenes, datos estructurados y llms.txt', () => {
  const html = buildPage();
  for (const re of [/<link rel="canonical" href="([^"]+)">/, /<meta property="og:url" content="([^"]+)">/, /<meta property="og:image" content="([^"]+)">/,
    /<meta name="twitter:image" content="([^"]+)">/]) { const m = re.exec(html); assert.ok(m && !m[1].includes('utm_') && !m[1].includes('?'), String(re)); }
  const ld = JSON.stringify(jsonLd());
  assert.ok(!ld.includes('utm_'), 'los datos estructurados no llevan marca de origen');
  assert.ok(!llmsTxt().includes('utm_') && !rd('docs/llms.txt').includes('utm_'), 'llms.txt no lleva marca de origen');
  const enLlms = llmsTxt().match(/https:\/\/www\.cardanschool\.com[^\s)]*/g) || [];
  assert.ok(enLlms.length >= 2);
  for (const u of enLlms) assert.ok([L.WEB_ES, L.ADVIENTO].includes(u), `llms.txt: ${u}`);
  for (const u of ld.match(/https:\/\/www\.cardanschool\.com[^"]*/g) || []) assert.ok([L.WEB_ES, `${L.WEB}/#organizacion`, L.ADVIENTO].includes(u), `JSON-LD: ${u}`);
  assert.doesNotMatch(rd('package.json'), /cardanschool\.com/);
});

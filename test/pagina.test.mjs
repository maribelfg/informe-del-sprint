// La página publicada es la que sale de src/ y del README; no llama a nada de fuera; cuenta lo mismo que el repo; y
// el informe que enseña es, byte a byte, el de ejemplo/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage, mdAHtml, enLinea, queSale, reglas, ejemplo, logica as L } from '../src/build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const texto = (html) => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const sinMarcas = (md) => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^\|[-| ]+\|$/gm, '').replace(/^- /gm, '')
  .replace(/\*\*|`|\|/g, ' ').replace(/\s+/g, ' ').trim();

test('docs/ está al día con src/, el README y el ejemplo (si falla: npm run build)', () => {
  assert.equal(rd('docs', 'index.html'), buildPage());
  assert.equal(L.EJEMPLO, 'ejemplo.html');
  assert.equal(rd('docs', L.EJEMPLO), rd('ejemplo', 'informe-del-sprint.html'), 'docs/ejemplo.html es el informe de ejemplo, sin tocar');
  assert.equal(ejemplo(), rd('ejemplo', 'informe-del-sprint.html'));
});

test('el informe de ejemplo se ve dentro de la página y se abre aparte, con su export y sus notas', () => {
  const html = buildPage();
  assert.match(html, /<iframe class="informe" src="ejemplo\.html" title="[^"]+"><\/iframe>/);
  assert.ok(html.includes('<a href="ejemplo.html">Ábrelo a pantalla completa</a>'));
  assert.ok(html.includes(`<a href="${L.REPO}/blob/main/ejemplo/sprint.csv">este export</a>`) && html.includes(`<a href="${L.REPO}/blob/main/ejemplo/notas.md">estas notas</a>`));
  assert.equal((html.match(/<iframe/g) || []).length, 1);
});

test('la página no carga nada de fuera: solo el informe, que está a su lado, y enlaces a la escuela y a sus repos', () => {
  const html = buildPage();
  assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(/.test(html), 'sin llamadas de red');
  assert.ok(!/<(script|link|img|iframe)[^>]+(src|href)="(https?:)?\/\//i.test(html.replace(/<link rel="canonical"[^>]*>/, '')), 'nada se carga desde fuera');
  assert.ok(!/url\(\s*["']?https?:/i.test(html), 'el CSS no carga nada de fuera');
  const codigo = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  assert.ok(codigo.length > 0 && !/localStorage|sessionStorage|indexedDB|document\.cookie/.test(codigo), 'no guarda nada');
  const cargas = [...html.matchAll(/<(?:script|img|iframe|link)[^>]*?\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'));
  assert.deepEqual(cargas, [L.PAGINA, L.EJEMPLO], 'el canonical (no se carga) y el informe de ejemplo');
  const permitidas = [L.PAGINA, L.REPO, L.WEB, L.BUILDER_RECAP, L.PLATON, 'https://schema.org'];
  for (const u of html.match(/https?:\/\/[^\s"'<>)`»]+/g) || []) assert.ok(permitidas.some((x) => u.startsWith(x)), `dirección no prevista: ${u}`);
  for (const f of ['logica.js', 'pagina.js']) assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/.test(rd('src', 'app', f)), `${f} no usa HTML ni evalúa texto`);
});

test('la página lleva la frase tal cual, quién hace qué, el aviso de ChatGPT y el crédito de la escuela', () => {
  const html = buildPage();
  for (const f of ['AGENTS.md', 'README.md']) assert.ok(rd(f).includes(L.FRASE), `${f} lleva la frase`);
  assert.ok(html.includes(`<code id="frase-empezar">${L.FRASE}</code>`) && html.includes('data-copiar="frase-empezar"'));
  assert.ok(texto(html).includes('en ChatGPT no funciona, porque su intérprete ejecuta Python, no Node'));
  assert.equal((html.match(/<ol class="pasos">[\s\S]*?<\/ol>/)[0].match(/<li>/g) || []).length, 3, 'tú, el programa y tu asistente');
  const pie = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  assert.match(pie, /Hecho con El informe de tu sprint · Cardan School · <a href="[^"]+">www\.cardanschool\.com<\/a>/);
  assert.ok(html.includes('alt="Cardan School · Your AI-native school"'));
  assert.ok(html.includes(`<a href="${L.REPO}">`));
});

test('qué sale y lo que hace y lo que no, enteros y tal como están en el README', () => {
  const t = texto(buildPage());
  const filas = queSale().split('\n').slice(2);
  assert.equal(filas.length, 5, 'la tabla de «Qué sale» del README tiene cinco filas');
  assert.equal(reglas().split('\n').filter((l) => l.startsWith('- ')).length, 4);
  for (const md of [filas.join('\n'), reglas()]) assert.ok(t.includes(sinMarcas(md)), `falta en la página: ${sinMarcas(md).slice(0, 60)}…`);
});

test('lo que viene del README se escapa antes de darle formato', () => {
  assert.equal(enLinea('<img src=x onerror=alert(1)> **a** `b`'), '&lt;img src=x onerror=alert(1)&gt; <strong>a</strong> <code>b</code>');
  assert.equal(enLinea('[uno](ejemplo/notas.md)'), `<a href="${L.REPO}/blob/main/ejemplo/notas.md">uno</a>`);
  assert.equal(mdAHtml('Uno\ndos.\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n- x\n  y\n'),
    '<p>Uno dos.</p>\n<table>\n<thead><tr><th>A</th><th>B</th></tr></thead>\n<tbody>\n<tr><td>1</td><td>2</td></tr>\n</tbody>\n</table>\n<ul>\n<li>x y</li>\n</ul>');
});

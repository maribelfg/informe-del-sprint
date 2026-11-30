// El programa: las cuentas del ejemplo son las que se hicieron a mano, el informe de ejemplo sale tal cual de él, las
// notas no pueden llevar cifras escritas a mano, no nombra a nadie, escapa lo que lee y no pisa ni usa la red.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { calcular, revisarNotas, montarPagina, leerCsv, leerFecha, laborables, SECCIONES, HECHO, DESCARTE, PIE } from '../informe.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const FECHAS = { inicio: '2026-11-16', fin: '2026-11-27' };
const csv = rd('ejemplo', 'sprint.csv');
const datos = calcular(csv, FECHAS);
const notas = rd('ejemplo', 'notas.md');
const filas = (id) => datos.cifras[id].filas.join(' ');

test('las cuentas del ejemplo son las que se hicieron a mano', () => {
  assert.equal(datos.nombre, 'Sprint 14');
  assert.equal(datos.unidad, 'puntos');
  const v = Object.fromEntries(Object.entries(datos.cifras).map(([k, c]) => [k, c.valor]));
  assert.deepEqual([v.comprometido, v.anadido, v.alcance, v.hecho, v.pendiente, v.hecho_comprometido, v.hecho_anadido], [46, 7, 53, 35, 18, 28, 7]);
  assert.deepEqual([v.porcentaje, v.porcentaje_comprometido, v.dias, v.tareas, v.tareas_hechas, v.tareas_pendientes, v.tareas_anadidas, v.sin_estimar], [66, 61, 10, 15, 11, 4, 4, 1]);
  assert.equal(filas('pendiente'), 'FAC-105 FAC-107 FAC-111 FAC-118');
  assert.equal(filas('anadido'), 'FAC-115 FAC-116 FAC-117 FAC-118');
  // Lo que quedaba al acabar cada día: lo creado hasta ese día menos lo hecho hasta ese día
  assert.equal(datos.burndown.inicio, 46);
  assert.deepEqual(datos.burndown.dias.map((d) => d.quedaba), [46, 42, 37, 37, 37, 32, 26, 23, 18, 18]);
  assert.deepEqual(datos.burndown.dias.map((d) => d.alcance), [46, 46, 46, 49, 51, 51, 53, 53, 53, 53]);
  assert.deepEqual(datos.pendientesPorPeso, { comprometidas: ['FAC-107', 'FAC-105', 'FAC-111'], a_mitad: ['FAC-118'] }, 'de más a menos peso; a igual peso, por su fila');
  assert.deepEqual(datos.avisos, ['Sin estimar (cuentan 0 puntos): FAC-118.']);
});

test('el informe de ejemplo es, tal cual, lo que sale del programa con el export y las notas de ejemplo', () => {
  assert.equal(rd('ejemplo', 'informe-del-sprint.html'), montarPagina(datos, notas), 'rehazlo: node informe.mjs sprint.csv --inicio 2026-11-16 --fin 2026-11-27 --notas notas.md');
  assert.deepEqual(revisarNotas(notas, datos), []);
});

test('nadie con nombre: el programa no lee la columna de la persona asignada', () => {
  const nombres = [...new Set(leerCsv(csv).slice(1).map((f) => f[4]).filter(Boolean))];
  assert.ok(nombres.length >= 3 && leerCsv(csv)[0][4] === 'Assignee', 'el ejemplo trae nombres inventados en esa columna');
  const html = rd('ejemplo', 'informe-del-sprint.html');
  for (const n of nombres) assert.ok(!html.includes(n) && !JSON.stringify(datos).includes(n), `sale ${n}`);
  assert.doesNotMatch(rd('informe.mjs'), /assignee|responsable|asignad[oa]\b.*:\s*\[/i, 'ningún alias para la columna de personas');
});

test('las notas: ni una cifra escrita a mano (ni con letras), solo marcas que existen y las cinco secciones', () => {
  const con = (de, a) => revisarNotas(notas.replace(de, a), datos);
  assert.ok(con('Se hizo {hecho}', 'Se hicieron 35 puntos').some((e) => e.includes('cifra escrita a mano')));
  assert.ok(con('Se hizo {hecho}', 'Se hicieron treinta y cinco puntos').some((e) => e.includes('cifra escrita a mano')));
  assert.ok(con('Se hizo {hecho}', 'Se hizo el doble').some((e) => e.includes('cifra escrita a mano')));
  assert.ok(con('{tarea:FAC-105}', '{tarea:FAC-999}').some((e) => e.includes('no hay ninguna tarea FAC-999')));
  assert.ok(con('{hecho}', '{hecho_inventado}').some((e) => e.includes('no hay ninguna cifra {hecho_inventado}')));
  assert.ok(con('## Lo que entró a mitad', '## Lo que entró').some((e) => e.includes('Las secciones tienen que ser')));
  assert.ok(con('Lo decide el equipo.', 'Lo decide el equipo. <script>x</script>').some((e) => e.includes('sin HTML')));
  assert.ok(revisarNotas(`${notas}\n## Otra\n\nAlgo.\n`, datos).length > 0, 'sin secciones de más');
  // Con marcas sí: también el nombre del sprint, que suele llevar un número
  assert.deepEqual(con('Se hizo {hecho}', 'En {sprint} se hizo {hecho}'), []);
  assert.throws(() => montarPagina(datos, notas.replace('Se hizo {hecho}', 'Se hicieron 35 puntos')), /Las notas no valen/);
  // AGENTS.md pide las mismas secciones, y las marcas que cita existen
  const a = rd('AGENTS.md');
  assert.ok(a.includes(SECCIONES.map((s) => `## ${s}`).join('\n\n')), 'AGENTS.md lista las mismas secciones, en orden');
  for (const [, id] of a.matchAll(/`\{(\w+)\}`/g)) assert.ok(datos.cifras[id], `AGENTS.md cita {${id}}, que no existe`);
});

test('lo que viene del CSV y de las notas se escribe como texto, nunca como HTML', () => {
  const malo = csv.replace('Exportar facturas a PDF', '"<img src=x onerror=alert(1)>, ""y comillas"""');
  const d = calcular(malo, { ...FECHAS, nombre: '"><script>alert(1)</script>' });
  const html = montarPagina(d, notas);
  assert.ok(!html.includes('<img src=x') && html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!html.includes('<script>alert(1)') && html.includes('&lt;script&gt;'));
});

test('el CSV: comillas, punto y coma, saltos de línea, la marca de Excel, y fechas de Jira, ISO y día/mes/año', () => {
  assert.deepEqual(leerCsv('﻿a;b\n"x;1";"dos\nlíneas"\r\n"con ""comillas""";z\n'), [['a', 'b'], ['x;1', 'dos\nlíneas'], ['con "comillas"', 'z']]);
  assert.equal(leerFecha('18/Nov/26 4:40 PM'), '2026-11-18');
  assert.equal(leerFecha('2026-11-18T10:00:00Z'), '2026-11-18');
  assert.equal(leerFecha('18/11/2026'), '2026-11-18');
  assert.equal(leerFecha('18/Dic/26'), '2026-12-18');
  assert.equal(leerFecha('Nov 18'), undefined, 'lo que no entiende no lo adivina');
  assert.equal(leerFecha(''), null);
  assert.deepEqual(laborables('2026-11-27', '2026-12-01'), ['2026-11-27', '2026-11-30', '2026-12-01'], 'sin fin de semana');
});

test('estados: los hechos y los descartados, que no cuentan; y se pueden cambiar', () => {
  const con = csv.replace('FAC-107,Pantalla de resumen trimestral,Story,To Do', 'FAC-107,Pantalla de resumen trimestral,Story,Canceled');
  const d = calcular(con, FECHAS);
  assert.equal(d.cifras.descartadas.valor, 1);
  assert.equal(d.cifras.alcance.valor, 45, 'sin sus 8 puntos');
  assert.deepEqual(d.estadosDescartados, ['Canceled']);
  assert.ok(d.avisos.some((x) => x.includes('Descartadas') && x.includes('FAC-107')));
  // Se puede nombrar en las notas y sale en la tabla, como descartada
  const html = montarPagina(d, notas.replace('no se empezó', 'se descartó'));
  assert.match(html, /<tr id="fila-FAC-107">.*descartada: no cuenta/);
  assert.deepEqual(revisarNotas(notas, d), []);
  assert.equal(calcular(con, { ...FECHAS, fuera: '' }).cifras.alcance.valor, 53, '--fuera "": cuenta todo');
  assert.equal(calcular(csv, { ...FECHAS, hecho: 'Done,In Review' }).cifras.hecho.valor, 40, '--hecho: In Review también');
  for (const e of ['Done', 'Cerrada', 'Completado']) assert.ok(HECHO.includes(e.toLowerCase()));
  for (const e of ['canceled', 'cancelado', 'duplicate']) assert.ok(DESCARTE.includes(e));
});

test('se para y dice qué hacer: sin columnas, con varios sprints, con fechas al revés', () => {
  assert.throws(() => calcular('a,b\n1,2\n', FECHAS), /No encuentro la columna de: clave, titulo, estado, creada.*--columna/);
  assert.throws(() => calcular(`${csv}FAC-200,Otra,Story,Done,,1,2026-11-16,2026-11-17,Sprint 15\n`, FECHAS), /varios sprints \(Sprint 14, Sprint 15\).*--sprint/);
  assert.equal(calcular(`${csv}FAC-200,Otra,Story,Done,,1,2026-11-16,2026-11-17,Sprint 15\n`, { ...FECHAS, sprint: 'Sprint 15' }).cifras.tareas.valor, 1);
  assert.throws(() => calcular(csv, { inicio: '2026-11-27', fin: '2026-11-16' }), /antes de --inicio/);
  assert.throws(() => calcular(csv, { inicio: '16/11/2026', fin: '2026-11-27' }), /AAAA-MM-DD/);
  const d = calcular(csv.replace('Custom field (Story Points)', 'Pts'), { ...FECHAS, columnas: { puntos: 'Pts' } });
  assert.equal(d.cifras.hecho.valor, 35, '--columna');
  assert.equal(calcular(csv.replace('Custom field (Story Points)', 'Otra cosa'), FECHAS).unidad, 'tareas', 'sin puntos, cuenta tareas');
});

test('la orden: sin --notas solo saca JSON; con --notas escribe una página y no pisa una que ya exista', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'informe-test-'));
  try {
    const node = (...args) => spawnSync(process.execPath, [path.join(root, 'informe.mjs'), ...args], { cwd: dir, encoding: 'utf8' });
    const csvRuta = path.join(root, 'ejemplo', 'sprint.csv'), notasRuta = path.join(root, 'ejemplo', 'notas.md');
    const r1 = node(csvRuta, '--inicio', FECHAS.inicio, '--fin', FECHAS.fin);
    assert.equal(r1.status, 0); assert.equal(JSON.parse(r1.stdout).cifras.hecho.valor, 35);
    assert.deepEqual(fs.readdirSync(dir), [], 'sin --notas no escribe nada');
    const r2 = node(csvRuta, '--inicio', FECHAS.inicio, '--fin', FECHAS.fin, '--notas', notasRuta, '--salida', 'i.html');
    assert.equal(r2.status, 0, r2.stderr); assert.deepEqual(fs.readdirSync(dir), ['i.html']);
    const r3 = node(csvRuta, '--inicio', FECHAS.inicio, '--fin', FECHAS.fin, '--notas', notasRuta, '--salida', 'i.html');
    assert.equal(r3.status, 1); assert.match(r3.stderr, /no lo piso/);
    assert.match(node(csvRuta).stderr, /--inicio y --fin/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('el programa no usa la red ni otros módulos, y su página no carga nada de fuera', () => {
  const codigo = rd('informe.mjs');
  assert.deepEqual([...codigo.matchAll(/^import .+ from '([^']+)';$/gm)].map((m) => m[1]), ['node:fs', 'node:path', 'node:url']);
  assert.doesNotMatch(codigo, /\b(fetch|XMLHttpRequest|WebSocket|require|child_process|http|https|net|eval)\s*\(|import\(/);
  assert.equal((codigo.match(/writeFileSync/g) || []).length, 1, 'escribe en un solo sitio: la página');
  const html = rd('ejemplo', 'informe-del-sprint.html');
  assert.doesNotMatch(html, /<(script|link|img|iframe)\b|url\(|@import/i, 'la página no carga nada ni ejecuta nada');
  assert.ok(html.includes('<meta name="robots" content="noindex">'));
  assert.ok(html.includes(PIE) && !/<a [^>]*cardanschool\.com/.test(html), 'el pie, como texto: se reenvía dentro de la empresa');
});

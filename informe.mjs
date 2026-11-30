#!/usr/bin/env node
// El informe de tu sprint: hace las cuentas de un sprint a partir del export de tu gestor de tareas (un CSV de Jira,
// Linear, ClickUp…) y monta una página con el avance y su porqué. Las cuentas las hace este archivo; el asistente
// solo escribe el porqué encima, y cada cifra lleva a las filas del export de las que sale.
//
// Sin dependencias y sin red: lee el CSV que le pasas y, con --notas, escribe una sola página HTML. Nada más.
//
//   node informe.mjs <export.csv> --inicio AAAA-MM-DD --fin AAAA-MM-DD            → las cifras, en JSON
//   node informe.mjs <export.csv> --inicio … --fin … --notas notas.md --salida informe-del-sprint.html → la página
//
// Opciones: --sprint "<nombre>" (si el export trae varios), --hecho "Done,Cerrado" (los estados que cuentan como
// hechos), --fuera "Canceled" (los descartados, que no cuentan; --fuera "" para que cuenten todos), --columna
// puntos="<cabecera>" (y clave, titulo, tipo, estado, creada, resuelta, sprint), --nombre "<texto>".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// --- Las columnas: cada una por los nombres con los que suele venir. Si no la encuentra, se le dice con --columna. ---
export const ALIAS = {
  clave: ['Issue key', 'Key', 'ID', 'Task ID', 'Task Custom ID', 'Clave', 'Identificador'],
  titulo: ['Summary', 'Title', 'Task Name', 'Name', 'Resumen', 'Título', 'Titulo', 'Nombre'],
  tipo: ['Issue Type', 'Type', 'Tipo', 'Tipo de incidencia'],
  estado: ['Status', 'Estado'],
  puntos: ['Custom field (Story Points)', 'Story Points', 'Story point estimate', 'Custom field (Story point estimate)', 'Estimate',
    'Sprint Points', 'Points', 'Puntos', 'Estimación', 'Estimacion', 'Puntos de historia'],
  creada: ['Created', 'Created At', 'Created at', 'Date Created', 'Creado', 'Creada', 'Fecha de creación'],
  resuelta: ['Resolved', 'Completed', 'Completed At', 'Completed at', 'Date Done', 'Date Closed', 'Done At', 'Resuelto', 'Resuelta',
    'Fecha de resolución', 'Completado'],
  sprint: ['Sprint', 'Cycle', 'Cycle Name', 'Ciclo'],
};
const OBLIGATORIAS = ['clave', 'titulo', 'estado', 'creada'];
// Los estados que cuentan como «hecho» si no se dice otra cosa (sin mayúsculas ni tildes).
export const HECHO = ['done', 'hecho', 'hecha', 'cerrado', 'cerrada', 'closed', 'resolved', 'resuelto', 'resuelta', 'completed', 'complete',
  'completado', 'completada', 'finalizado', 'finalizada', 'terminado', 'terminada', 'listo', 'lista'];
// Los estados de lo que se descartó: no cuentan ni como hecho ni como pendiente (salen de las cuentas, y se dice).
export const DESCARTE = ['canceled', 'cancelled', 'cancelado', 'cancelada', 'descartado', 'descartada', "won't do", 'wont do', "won't fix",
  'duplicate', 'duplicado', 'duplicada', 'rechazado', 'rechazada'];
const normal = (s) => String(s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// --- CSV: comillas, comas o punto y coma, saltos de línea dentro de un campo y la marca BOM de Excel. ---
export function leerCsv(texto) {
  texto = texto.replace(/^﻿/, '');
  const primera = texto.split(/\r?\n/)[0];
  const sep = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ';' : ',';
  const filas = []; let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; } else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => f.some((x) => x.trim() !== ''));
}

// --- Fechas: solo el día (la hora no cambia nada en un sprint). ISO, el formato de Jira y día/mes/año. ---
const MESES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  ene: 1, abr: 4, ago: 8, dic: 12 };
const iso = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export function leerFecha(s) {
  s = String(s || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/([A-Za-z]{3})\/(\d{2}|\d{4})\b/);
  if (m) { const mes = MESES[m[2].toLowerCase()]; return mes ? iso(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), mes, Number(m[1])) : undefined; }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (m) return iso(Number(m[3]), Number(m[2]), Number(m[1]));
  return undefined; // no se entiende: se avisa
}
const leerPuntos = (s) => { const t = String(s || '').trim().replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : undefined; };
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const NOMBRES_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const aDate = (f) => { const [a, m, d] = f.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
export const fechaLarga = (f) => { const x = aDate(f); return `${DIAS[x.getUTCDay()]} ${x.getUTCDate()} de ${NOMBRES_MES[x.getUTCMonth()]} de ${x.getUTCFullYear()}`; };
export function laborables(inicio, fin) {
  const out = [];
  for (let x = aDate(inicio); x <= aDate(fin); x = new Date(x.getTime() + 86400000)) if (x.getUTCDay() % 6 !== 0) out.push(x.toISOString().slice(0, 10));
  return out;
}

class ErrorDeUso extends Error {}

// --- Las cuentas. Devuelve las tareas que cuentan, cada cifra con sus filas, el burndown y los avisos. ---
export function calcular(texto, { inicio, fin, sprint, hecho, fuera: opcionFuera, columnas = {}, nombre } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio || '') || !/^\d{4}-\d{2}-\d{2}$/.test(fin || '')) throw new ErrorDeUso('Faltan --inicio y --fin, como AAAA-MM-DD.');
  if (fin < inicio) throw new ErrorDeUso('--fin va antes de --inicio.');
  const filas = leerCsv(texto);
  if (filas.length < 2) throw new ErrorDeUso('El CSV no tiene filas.');
  const cab = filas[0].map((c) => c.trim());
  // Qué columna es cada cosa: la que diga --columna o la primera cuyo nombre esté en ALIAS. Una cabecera repetida
  // (Jira repite «Sprint») se lee entera: vale el primer valor no vacío.
  const indices = {}, usadas = {};
  for (const [k, alias] of Object.entries(ALIAS)) {
    const nombres = columnas[k] ? [columnas[k]] : alias;
    const n = nombres.map(normal).find((a) => cab.some((c) => normal(c) === a));
    if (columnas[k] && n === undefined) throw new ErrorDeUso(`No hay ninguna columna «${columnas[k]}» en el CSV.`);
    if (n !== undefined) { indices[k] = cab.map((c, i) => (normal(c) === n ? i : -1)).filter((i) => i >= 0); usadas[k] = cab[indices[k][0]]; }
  }
  const faltan = OBLIGATORIAS.filter((k) => !indices[k]);
  if (faltan.length) throw new ErrorDeUso(`No encuentro la columna de: ${faltan.join(', ')}. Cabeceras del CSV: ${cab.join(' | ')}. Dímela con --columna ${faltan[0]}="<cabecera>".`);
  const valor = (f, k) => (indices[k] || []).map((i) => (f[i] || '').trim()).find((v) => v !== '') || '';

  const avisos = [];
  const estadosHechos = (hecho ? hecho.split(',') : HECHO).map(normal);
  const estadosFuera = (opcionFuera !== undefined ? opcionFuera.split(',').filter((x) => x.trim()) : DESCARTE).map(normal);
  const descartadas = [];
  let todas = filas.slice(1).map((f, i) => ({ fila: i + 2, clave: valor(f, 'clave'), titulo: valor(f, 'titulo'), tipo: valor(f, 'tipo'), estado: valor(f, 'estado'),
    puntosTxt: valor(f, 'puntos'), creadaTxt: valor(f, 'creada'), resueltaTxt: valor(f, 'resuelta'),
    sprints: (indices.sprint || []).map((j) => (f[j] || '').trim()).filter(Boolean) }));
  // El sprint: el que se pida, o el único que traiga el export.
  const vistos = [...new Set(todas.flatMap((t) => t.sprints))];
  let elegido = sprint || null;
  if (!elegido && vistos.length > 1) throw new ErrorDeUso(`El export trae varios sprints (${vistos.join(', ')}). Dime cuál con --sprint.`);
  if (!elegido && vistos.length === 1) elegido = vistos[0];
  if (sprint && !vistos.includes(sprint)) throw new ErrorDeUso(`No hay ninguna tarea del sprint «${sprint}». Sprints del export: ${vistos.join(', ') || 'ninguno'}.`);
  if (sprint) todas = todas.filter((t) => t.sprints.includes(sprint));

  const tareas = [], fuera = [];
  for (const t of todas) {
    t.creada = leerFecha(t.creadaTxt); t.resuelta = leerFecha(t.resueltaTxt); t.puntos = leerPuntos(t.puntosTxt);
    if (!t.clave) { avisos.push(`La fila ${t.fila} no tiene clave: no cuenta.`); continue; }
    if (t.creada === undefined || t.creada === null) { avisos.push(`${t.clave}: no entiendo la fecha de creación («${t.creadaTxt}»): no cuenta.`); continue; }
    if (t.resuelta === undefined) { avisos.push(`${t.clave}: no entiendo la fecha de resolución («${t.resueltaTxt}»): cuenta como sin resolver.`); t.resuelta = null; }
    if (t.puntos === undefined) { avisos.push(`${t.clave}: los puntos no son un número («${t.puntosTxt}»): cuenta como sin estimar.`); t.puntos = null; }
    t.hecha = estadosHechos.includes(normal(t.estado));
    if (t.creada > fin) { fuera.push(t); continue; } // creada después del sprint
    if (!t.hecha && estadosFuera.includes(normal(t.estado))) { descartadas.push(t); continue; } // descartada: no cuenta
    if (t.hecha && t.resuelta && t.resuelta < inicio) { fuera.push(t); continue; } // terminada antes de empezar
    if (t.hecha && t.resuelta && t.resuelta > fin) t.hecha = false; // se terminó después: el último día seguía pendiente
    if (t.hecha && !t.resuelta) avisos.push(`${t.clave}: está hecha pero no tiene fecha de resolución: cuenta como hecha el último día.`);
    t.entro = t.creada <= inicio ? 'inicio' : 'mitad';
    tareas.push(t);
  }
  if (!tareas.length) throw new ErrorDeUso('Ninguna tarea cae en esas fechas.');
  if (fuera.length) avisos.push(`Fuera del sprint por sus fechas (creadas después del final o terminadas antes del principio): ${fuera.map((t) => t.clave).join(', ')}.`);
  if (descartadas.length) avisos.push(`Descartadas, fuera de las cuentas (${[...new Set(descartadas.map((t) => t.estado))].join(', ')}): ${descartadas.map((t) => t.clave).join(', ')}.`);

  const unidad = indices.puntos && tareas.some((t) => t.puntos !== null) ? 'puntos' : 'tareas';
  const peso = (t) => (unidad === 'puntos' ? t.puntos || 0 : 1);
  const sinEstimar = unidad === 'puntos' ? tareas.filter((t) => t.puntos === null) : [];
  if (sinEstimar.length) avisos.push(`Sin estimar (cuentan 0 puntos): ${sinEstimar.map((t) => t.clave).join(', ')}.`);
  const suma = (ts) => ts.reduce((s, t) => s + peso(t), 0);
  const claves = (ts) => ts.map((t) => t.clave);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const u = (n) => (unidad === 'puntos' ? `${n} ${n === 1 ? 'punto' : 'puntos'}` : `${n} ${n === 1 ? 'tarea' : 'tareas'}`);
  const tt = (n) => `${n} ${n === 1 ? 'tarea' : 'tareas'}`;

  const ini = tareas.filter((t) => t.entro === 'inicio'), mit = tareas.filter((t) => t.entro === 'mitad');
  const hechas = tareas.filter((t) => t.hecha), pendientes = tareas.filter((t) => !t.hecha);
  const iniHechas = ini.filter((t) => t.hecha), mitHechas = mit.filter((t) => t.hecha);
  const dias = laborables(inicio, fin);
  const c = (valor, texto, como, ts) => ({ valor, texto, como, filas: claves(ts) });
  const cifras = {
    sprint: c(nombre || elegido || 'El sprint', nombre || elegido || 'el sprint', 'El nombre del sprint, del export o de --nombre.', []),
    inicio: c(inicio, fechaLarga(inicio), 'El primer día del sprint, como se pasó con --inicio.', []),
    fin: c(fin, fechaLarga(fin), 'El último día del sprint, como se pasó con --fin.', []),
    dias: c(dias.length, `${dias.length} días laborables`, 'De lunes a viernes entre el primer día y el último, los dos incluidos.', []),
    comprometido: c(suma(ini), u(suma(ini)), 'Lo que ya estaba creado el primer día del sprint.', ini),
    anadido: c(suma(mit), u(suma(mit)), 'Lo que se creó después del primer día.', mit),
    alcance: c(suma(tareas), u(suma(tareas)), 'Lo comprometido más lo que entró a mitad.', tareas),
    hecho: c(suma(hechas), u(suma(hechas)), 'Lo que el último día estaba en un estado de hecho.', hechas),
    pendiente: c(suma(pendientes), u(suma(pendientes)), 'Lo que el último día no estaba hecho.', pendientes),
    hecho_comprometido: c(suma(iniHechas), u(suma(iniHechas)), 'De lo comprometido, lo que se terminó.', iniHechas),
    hecho_anadido: c(suma(mitHechas), u(suma(mitHechas)), 'De lo que entró a mitad, lo que se terminó.', mitHechas),
    porcentaje: c(pct(suma(hechas), suma(tareas)), `${pct(suma(hechas), suma(tareas))} %`, 'Lo hecho entre todo el alcance, redondeado.', hechas),
    porcentaje_comprometido: c(pct(suma(iniHechas), suma(ini)), `${pct(suma(iniHechas), suma(ini))} %`, 'Lo hecho de lo comprometido entre lo comprometido, redondeado.', iniHechas),
    tareas: c(tareas.length, tt(tareas.length), 'Todas las tareas del sprint.', tareas),
    tareas_hechas: c(hechas.length, tt(hechas.length), 'Las tareas hechas.', hechas),
    tareas_pendientes: c(pendientes.length, tt(pendientes.length), 'Las tareas sin hacer.', pendientes),
    tareas_anadidas: c(mit.length, tt(mit.length), 'Las tareas que entraron a mitad.', mit),
    descartadas: c(descartadas.length, tt(descartadas.length), 'Las tareas descartadas (canceladas, duplicadas…): no cuentan ni como hechas ni como pendientes.', descartadas),
    sin_estimar: c(sinEstimar.length, tt(sinEstimar.length), 'Las tareas sin puntos (cuentan cero).', sinEstimar),
  };
  // El burndown: lo que quedaba al acabar cada día laborable. Lo que se terminó sin fecha cuenta el último día.
  const resueltaEn = (t) => t.resuelta || fin;
  const quedaba = (d) => suma(tareas.filter((t) => t.creada <= d)) - suma(hechas.filter((t) => resueltaEn(t) <= d));
  const burndown = { inicio: suma(ini), dias: dias.map((d) => ({ dia: d, quedaba: quedaba(d), alcance: suma(tareas.filter((t) => t.creada <= d)) })) };
  // Lo que se queda, de más a menos peso (a igual peso, por su orden en el export): el asistente no ordena nada.
  const porPeso = (ts) => [...ts].sort((a, b) => peso(b) - peso(a) || a.fila - b.fila).map((t) => t.clave);
  return { nombre: nombre || elegido || 'El sprint', sprint: elegido, unidad, columnas: usadas,
    columnasQueFaltan: Object.keys(ALIAS).filter((k) => !indices[k]), estados: [...new Set([...tareas, ...descartadas].map((t) => t.estado))],
    estadosHechos: [...new Set(hechas.map((t) => t.estado))], estadosDescartados: [...new Set(descartadas.map((t) => t.estado))],
    pendientesPorPeso: { comprometidas: porPeso(pendientes.filter((t) => t.entro === 'inicio')), a_mitad: porPeso(pendientes.filter((t) => t.entro === 'mitad')) },
    cifras, burndown, avisos,
    tareas: tareas.map(({ fila, clave, titulo, tipo, estado, puntos, creada, resuelta, hecha, entro }) => ({ fila, clave, titulo, tipo, estado, puntos, creada, resuelta, hecha, entro })),
    // Las descartadas no cuentan, pero se ven en la tabla y se pueden nombrar en las notas
    descartadas: descartadas.map(({ fila, clave, titulo, tipo, estado, puntos, creada, resuelta }) => ({ fila, clave, titulo, tipo, estado, puntos, creada, resuelta, descartada: true })) };
}

// --- Las notas del asistente: las secciones, y ninguna cifra escrita a mano. ---
export const SECCIONES = ['En una frase', 'Qué se terminó', 'Qué se quedó y por qué', 'Lo que entró a mitad', 'Para el próximo sprint'];
const MARCA = /\{(tarea:)?([^{}\s]+)\}/g;
// Un número escrito con letras también es una cifra (no se cuentan «un», «una» ni «mitad», que se usan para todo).
const NUMEROS = /(?<![\p{L}])(dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\p{L}+|veinte|veinti\p{L}+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|cientos|mil|docena|doble|triple|ambos|ambas|por ciento)(?![\p{L}])/iu;
export function revisarNotas(md, datos) {
  const errores = [], lineas = md.replace(/\r\n/g, '\n').split('\n');
  const titulos = lineas.filter((l) => l.startsWith('## ')).map((l) => l.slice(3).trim());
  if (JSON.stringify(titulos) !== JSON.stringify(SECCIONES)) errores.push(`Las secciones tienen que ser, en este orden: ${SECCIONES.map((s) => `## ${s}`).join(' · ')}.`);
  const claves = new Set([...datos.tareas, ...datos.descartadas].map((t) => t.clave));
  lineas.forEach((l, i) => {
    for (const [, tarea, id] of l.matchAll(MARCA)) {
      if (tarea && !claves.has(id)) errores.push(`Línea ${i + 1}: no hay ninguna tarea ${id} en el sprint.`);
      if (!tarea && !datos.cifras[id]) errores.push(`Línea ${i + 1}: no hay ninguna cifra {${id}}. Las que hay: ${Object.keys(datos.cifras).join(', ')}.`);
    }
    const sinMarcas = l.replace(MARCA, '');
    if (/\d/.test(sinMarcas) || (!l.startsWith('## ') && NUMEROS.test(sinMarcas))) {
      errores.push(`Línea ${i + 1}: lleva una cifra escrita a mano (también con letras). Usa una marca ({hecho}, {tareas_anadidas}, {tarea:CLAVE}…) o nombra las tareas: «${l.trim()}»`);
    }
    if (/<|>/.test(l.replace(/^>\s/, ''))) errores.push(`Línea ${i + 1}: sin HTML ni signos < >.`);
  });
  for (const s of SECCIONES) {
    const i = lineas.findIndex((l) => l.trim() === `## ${s}`);
    if (i < 0) continue;
    const resto = lineas.slice(i + 1); const fin = resto.findIndex((l) => l.startsWith('## '));
    if (!(fin < 0 ? resto : resto.slice(0, fin)).some((l) => l.trim())) errores.push(`«${s}» está vacía.`);
  }
  return errores;
}

// --- La página: un solo HTML, sin nada de fuera. Lo que viene del CSV o de las notas va siempre escapado. ---
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const ancla = (clave) => `fila-${encodeURIComponent(clave).replace(/%/g, '_')}`;
// El pie del informe va como texto, sin enlace a la web: el informe se reenvía dentro de la empresa.
export const PIE = 'Hecho con El informe de tu sprint · Cardan School · www.cardanschool.com';
const REPO = 'https://github.com/CardanSchool/informe-del-sprint';
function enLinea(texto, datos) {
  return esc(texto).replace(/\{(tarea:)?([^{}\s]+)\}/g, (_, tarea, id) => {
    if (tarea) { const t = [...datos.tareas, ...datos.descartadas].find((x) => x.clave === id); return `<a class="tarea" href="#${ancla(id)}" title="${esc(t.titulo)}">${esc(id)}</a>`; }
    return `<a class="cifra" href="#cifra-${id}">${esc(datos.cifras[id].texto)}</a>`;
  }).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
function notasAHtml(md, datos) {
  const out = []; let lista = null, parrafo = [];
  const cerrar = () => { if (parrafo.length) out.push(`<p>${enLinea(parrafo.join(' '), datos)}</p>`); parrafo = []; if (lista) { out.push(`<ul>${lista.map((l) => `<li>${enLinea(l, datos)}</li>`).join('')}</ul>`); lista = null; } };
  const secciones = {};
  let actual = null;
  for (const l of md.replace(/\r\n/g, '\n').split('\n')) {
    if (l.startsWith('## ')) { cerrar(); if (actual) secciones[actual] = out.splice(0).join('\n'); actual = l.slice(3).trim(); continue; }
    if (!l.trim()) { cerrar(); continue; }
    if (l.startsWith('- ')) { if (parrafo.length) cerrar(); (lista ||= []).push(l.slice(2)); continue; }
    if (/^ {2,}\S/.test(l) && lista) { lista[lista.length - 1] += ` ${l.trim()}`; continue; }
    if (lista) cerrar();
    parrafo.push(l.trim());
  }
  cerrar(); if (actual) secciones[actual] = out.join('\n');
  return secciones;
}
function grafica(datos) {
  const W = 640, H = 260, mi = 44, md = 16, ms = 16, mb = 40;
  const pts = [{ dia: 'inicio', quedaba: datos.burndown.inicio, alcance: datos.burndown.inicio }, ...datos.burndown.dias];
  const max = Math.max(...pts.map((p) => p.alcance), 1);
  const x = (i) => mi + (i * (W - mi - md)) / (pts.length - 1), y = (v) => ms + (H - ms - mb) * (1 - v / max);
  const linea = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ideal = pts.map((_, i) => datos.burndown.inicio * (1 - i / (pts.length - 1)));
  const etiquetas = pts.map((p, i) => (i === 0 ? '' : `<text x="${x(i).toFixed(1)}" y="${H - mb + 18}" text-anchor="middle">${'DLMXJVS'[aDate(p.dia).getUTCDay()]} ${aDate(p.dia).getUTCDate()}</text>`)).join('');
  const marcas = [0, Math.round(max / 2), max].map((v) => `<text x="${mi - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v}</text><line x1="${mi}" x2="${W - md}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="rejilla"/>`).join('');
  const puntos = pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.quedaba).toFixed(1)}" r="3"><title>${i ? fechaLarga(p.dia) : 'Al empezar'}: quedaban ${p.quedaba} ${datos.unidad}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lo que quedaba al acabar cada día, frente a la línea ideal">
${marcas}<path d="${linea(pts.map((p) => p.alcance))}" class="alcance"/><path d="${linea(ideal)}" class="ideal"/><path d="${linea(pts.map((p) => p.quedaba))}" class="real"/>${puntos}${etiquetas}
</svg>`;
}
export function montarPagina(datos, md) {
  const errores = revisarNotas(md, datos);
  if (errores.length) throw new ErrorDeUso(`Las notas no valen:\n- ${errores.join('\n- ')}`);
  const s = notasAHtml(md, datos), C = datos.cifras;
  const tarjeta = (id, rotulo, extra = '') => `<a class="tarjeta" href="#cifra-${id}"><span class="rotulo">${rotulo}</span><span class="valor">${esc(C[id].texto)}</span>${extra}</a>`;
  const fila = (t) => `<tr id="${ancla(t.clave)}"><td><code>${esc(t.clave)}</code></td><td>${esc(t.titulo)}</td><td>${esc(t.tipo)}</td><td>${esc(t.estado)}</td><td>${t.puntos === null ? 'sin estimar' : esc(t.puntos)}</td><td>${esc(t.creada)}</td><td>${esc(t.resuelta || '')}</td><td>${t.descartada ? 'descartada: no cuenta' : `${t.entro === 'inicio' ? 'al empezar' : 'a mitad'} · ${t.hecha ? 'hecha' : 'pendiente'}`}</td><td>${t.fila}</td></tr>`;
  const deDonde = Object.entries(C).map(([id, c]) => `<li id="cifra-${id}"><strong>${esc(c.texto)}</strong> <code>{${id}}</code>. ${esc(c.como)}${c.filas.length ? ` Filas: ${c.filas.map((k) => `<a href="#${ancla(k)}">${esc(k)}</a>`).join(', ')}.` : ''}</li>`).join('\n');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(datos.nombre)} · El informe de tu sprint</title>
<style>
:root { --tinta: #1A1714; --papel: #F2EDE6; --blanco: #FFFFFF; --apagado: #6B6560; --raya: #DCD4C9; --acento: #C4693A; color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--papel); color: var(--tinta); font: 400 16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 860px; margin: 0 auto; padding: 32px 16px 48px; }
a { color: inherit; text-underline-offset: 3px; }
.antetitulo, .rotulo, th, h2 { font: 400 12px/1.4 ui-monospace, Menlo, Consolas, monospace; letter-spacing: .12em; text-transform: uppercase; color: var(--apagado); }
h1 { font: 600 clamp(30px, 5vw, 44px)/1.1 Georgia, "Times New Roman", serif; margin: 6px 0 6px; }
.fechas { color: var(--apagado); margin: 0 0 24px; }
.frase { font: 400 20px/1.45 Georgia, serif; margin: 0 0 28px; }
.tarjetas { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 0 0 28px; }
.tarjeta { display: block; background: var(--blanco); border: 1px solid var(--raya); border-radius: 2px; padding: 14px; text-decoration: none; }
.tarjeta .valor { display: block; font: 600 24px/1.2 Georgia, serif; margin-top: 6px; }
.tarjeta .de { display: block; color: var(--apagado); font-size: 13px; margin-top: 2px; }
.tarjeta.principal { border-color: var(--acento); }
.tarjeta.principal .valor { color: var(--acento); }
section { background: var(--blanco); border: 1px solid var(--raya); border-radius: 2px; padding: 22px 24px; margin: 0 0 16px; }
h2 { margin: 0 0 10px; }
section p, section ul { margin: 0 0 10px; max-width: 680px; }
section li { margin: 0 0 6px; }
a.cifra { font-weight: 600; color: var(--acento); text-decoration: none; border-bottom: 1px dotted var(--acento); }
a.tarea { font: 400 .9em ui-monospace, Menlo, Consolas, monospace; }
svg { width: 100%; height: auto; display: block; font: 11px ui-monospace, Menlo, Consolas, monospace; fill: var(--apagado); }
svg path { fill: none; } svg .real { stroke: var(--acento); stroke-width: 2.5; } svg .ideal { stroke: var(--apagado); stroke-dasharray: 5 5; stroke-width: 1.5; }
svg .alcance { stroke: var(--tinta); stroke-opacity: .35; stroke-width: 1.5; } svg circle { fill: var(--acento); } svg .rejilla { stroke: var(--raya); }
.leyenda { font-size: 13px; color: var(--apagado); }
.leyenda i { display: inline-block; width: 18px; height: 0; vertical-align: middle; margin: 0 6px 0 12px; border-top: 2.5px solid var(--acento); }
.leyenda i.ideal { border-top: 1.5px dashed var(--apagado); } .leyenda i.alcance { border-top: 1.5px solid rgba(26,23,20,.35); }
.tabla { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
th, td { text-align: left; vertical-align: top; padding: 7px 10px 7px 0; border-top: 1px solid var(--raya); }
th { border-top: 0; }
td:first-child, td:nth-child(6), td:nth-child(7) { white-space: nowrap; }
tr:target, li:target { background: #FBEFE7; }
.de-donde li { font-size: 14px; }
.avisos li { color: var(--apagado); }
footer { font: 400 12px/1.6 ui-monospace, Menlo, Consolas, monospace; color: var(--apagado); margin-top: 24px; }
@media (max-width: 640px) { .tarjetas { grid-template-columns: repeat(2, minmax(0, 1fr)); } section { padding: 18px 16px; } }
@media print { body { background: none; } section, .tarjeta { break-inside: avoid; } }
</style>
</head>
<body>
<main>
<p class="antetitulo">El informe de tu sprint</p>
<h1>${esc(datos.nombre)}</h1>
<p class="fechas">Del ${esc(C.inicio.texto)} al ${esc(C.fin.texto)} · ${esc(C.dias.texto)}</p>
<div class="frase">${s['En una frase']}</div>
<div class="tarjetas">
${tarjeta('hecho', 'Hecho', `<span class="de">de ${esc(C.alcance.texto)} · ${esc(C.porcentaje.texto)}</span>`).replace('class="tarjeta"', 'class="tarjeta principal"')}
${tarjeta('comprometido', 'Comprometido al empezar', `<span class="de">hecho: ${esc(C.porcentaje_comprometido.texto)}</span>`)}
${tarjeta('anadido', 'Entró a mitad', `<span class="de">${esc(C.tareas_anadidas.texto)}</span>`)}
${tarjeta('pendiente', 'Se queda sin hacer', `<span class="de">${esc(C.tareas_pendientes.texto)}</span>`)}
</div>
<section>
<h2>Lo que quedaba cada día</h2>
${grafica(datos)}
<p class="leyenda"><i></i>lo que quedaba <i class="ideal"></i>a ritmo constante desde lo comprometido <i class="alcance"></i>el alcance, con lo que entró</p>
</section>
<section><h2>Qué se terminó</h2>
${s['Qué se terminó']}</section>
<section><h2>Qué se quedó y por qué</h2>
${s['Qué se quedó y por qué']}</section>
<section><h2>Lo que entró a mitad</h2>
${s['Lo que entró a mitad']}</section>
<section><h2>Para el próximo sprint</h2>
${s['Para el próximo sprint']}</section>
<section class="avisos"><h2>Lo que estas cuentas no saben</h2>
<ul>
<li>El export dice cuándo se creó cada tarea, no cuándo entró en el sprint: una tarea antigua que se metió a mitad cuenta como comprometida al empezar.</li>
<li>Cuenta en ${esc(datos.unidad)}${datos.unidad === 'puntos' ? '' : ' (el export no trae puntos)'}, por días laborables y sin horas.</li>
<li>Cuentan como hechos estos estados: ${esc(datos.estadosHechos.join(', ') || 'ninguno')}.${datos.estadosDescartados.length ? ` No cuentan, por descartadas: ${esc(datos.estadosDescartados.join(', '))}.` : ''}</li>
${datos.avisos.map((a) => `<li>${esc(a)}</li>`).join('\n')}
</ul></section>
<section class="de-donde"><h2>De dónde sale cada cifra</h2>
<ul>
${deDonde}
</ul>
<div class="tabla"><table>
<thead><tr><th>Clave</th><th>Tarea</th><th>Tipo</th><th>Estado</th><th>Puntos</th><th>Creada</th><th>Resuelta</th><th>Cuenta como</th><th>Fila del CSV</th></tr></thead>
<tbody>
${[...datos.tareas, ...datos.descartadas].map(fila).join('\n')}
</tbody></table></div>
</section>
<footer>Las cuentas las hace el código de <a href="${REPO}">informe-del-sprint</a> a partir del export; el texto lo escribe tu asistente con esas cifras.<br>
${PIE}</footer>
</main>
</body>
</html>
`;
}

// --- La orden. ---
export function opciones(argv) {
  const o = { columnas: {} }, sueltos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { sueltos.push(a); continue; }
    const v = argv[++i];
    if (v === undefined) throw new ErrorDeUso(`Falta el valor de ${a}.`);
    if (a === '--columna') { const m = v.match(/^(\w+)=(.+)$/); if (!m || !ALIAS[m[1]]) throw new ErrorDeUso(`--columna va así: puntos="Story Points" (una de: ${Object.keys(ALIAS).join(', ')}).`); o.columnas[m[1]] = m[2]; }
    else if (['--inicio', '--fin', '--sprint', '--hecho', '--fuera', '--notas', '--salida', '--nombre'].includes(a)) o[a.slice(2)] = v;
    else throw new ErrorDeUso(`No conozco la opción ${a}.`);
  }
  if (sueltos.length !== 1) throw new ErrorDeUso('Pásame un solo CSV: node informe.mjs <export.csv> --inicio AAAA-MM-DD --fin AAAA-MM-DD');
  o.csv = sueltos[0];
  return o;
}
function principal() {
  try {
    const o = opciones(process.argv.slice(2));
    const datos = calcular(fs.readFileSync(o.csv, 'utf8'), o);
    if (!o.notas) { process.stdout.write(`${JSON.stringify(datos, null, 2)}\n`); return; }
    const salida = o.salida || 'informe-del-sprint.html';
    if (fs.existsSync(salida)) throw new ErrorDeUso(`Ya existe ${salida}: no lo piso. Dime otro nombre con --salida.`);
    fs.writeFileSync(salida, montarPagina(datos, fs.readFileSync(o.notas, 'utf8')));
    process.stdout.write(`Listo: ${path.resolve(salida)}\n`);
  } catch (e) {
    process.stderr.write(`${e instanceof ErrorDeUso ? e.message : `Algo ha fallado: ${e.message}`}\n`);
    process.exitCode = 1;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();

// Monta la página de la herramienta: un solo HTML, sin nada externo, a partir de las piezas de `src/app` y de las
// preguntas frecuentes y las tablas del README. A su lado deja el informe de ejemplo, tal cual sale de
// `informe.mjs`, para verlo dentro de la página. `node src/build.mjs` regenera `docs/index.html`,
// `docs/ejemplo.html` y `docs/llms.txt`. Los archivos de `src/app/*.js` no son módulos: comparten ámbito.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(here, '..');
const rd = (f) => fs.readFileSync(path.join(here, 'app', f), 'utf8').replace(/\r\n/g, '\n');
const rdRaiz = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8').replace(/\r\n/g, '\n');
const script = (code) => `<script>\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dataSvg = (txt) => `data:image/svg+xml;base64,${Buffer.from(txt).toString('base64')}`;

// La lógica, cargada igual que en la página: una sola fuente para Node y para el navegador.
export const logica = new Function(`${rd('logica.js')}
  return { NOMBRE, REPO, PAGINA, WEB, WEB_ES, FRASE, EJEMPLO, ADVIENTO, ADVIENTO_VISIBLE, ADVIENTO_DURANTE, ADVIENTO_DESPUES,
    BUILDER_RECAP, PLATON, DIA, UTM_ORIGEN, UTM_CAMPANA, UTM_MEDIOS, TEMARIO_GIT, conUtm, lineaAdviento };`)();
const L = logica;

// --- Markdown → HTML, solo lo que usa el README: párrafos, listas, tablas, negrita, código y enlaces. Todo el texto
// se escapa antes de darle formato. Un enlace relativo apunta al archivo en el repo; uno a la web de la escuela pasa
// a decir que viene de la página.
const destino = (u) => {
  if (!/^https?:/.test(u)) return `${L.REPO}/blob/main/${u}`;
  if (!u.startsWith(L.WEB)) return u;
  return L.conUtm(u.replace(/&amp;/g, '&').split('?')[0], 'pagina').replace(/&/g, '&amp;');
};
export function enLinea(md) {
  return esc(md)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${destino(u)}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
export function mdAHtml(md) {
  const lineas = md.replace(/\r\n/g, '\n').split('\n'), out = [];
  const celdas = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (let i = 0; i < lineas.length;) {
    const l = lineas[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('|')) {
      const filas = []; while (i < lineas.length && lineas[i].startsWith('|')) filas.push(celdas(lineas[i++]));
      const [cab, , ...cuerpo] = filas;
      const cabecera = cab.some(Boolean) ? `<thead><tr>${cab.map((c) => `<th>${enLinea(c)}</th>`).join('')}</tr></thead>\n` : '';
      out.push(`<table>\n${cabecera}<tbody>\n${cuerpo.map((f) => `<tr>${f.map((c) => `<td>${enLinea(c)}</td>`).join('')}</tr>`).join('\n')}\n</tbody>\n</table>`);
      continue;
    }
    if (l.startsWith('- ')) {
      const items = [];
      while (i < lineas.length && (lineas[i].startsWith('- ') || (items.length && /^ {2,}\S/.test(lineas[i])))) {
        if (lineas[i].startsWith('- ')) items.push(lineas[i].slice(2)); else items[items.length - 1] += ` ${lineas[i].trim()}`;
        i++;
      }
      out.push(`<ul>\n${items.map((t) => `<li>${enLinea(t)}</li>`).join('\n')}\n</ul>`);
      continue;
    }
    const parrafo = [];
    while (i < lineas.length && lineas[i].trim() && !/^(\||- )/.test(lineas[i])) parrafo.push(lineas[i++].trim());
    out.push(`<p>${enLinea(parrafo.join(' '))}</p>`);
  }
  return out.join('\n');
}

// --- Lo que sale del README (una sola fuente): las preguntas frecuentes, la tabla de «Qué sale» y lo que hace y no. ---
const seccion = (titulo) => (rdRaiz('README.md').split(new RegExp(`^## ${titulo}\\s*$`, 'm'))[1] || '').split(/^## /m)[0];
const plano = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();
// Bloques «**¿Pregunta?**» + respuesta, en texto plano.
export function faq() {
  return seccion('Preguntas frecuentes').split(/\n\s*\n/).map((b) => b.trim().match(/^\*\*(¿[^*]+\?)\*\*\s*\n([\s\S]+)$/)).filter(Boolean)
    .map(([, q, a]) => ({ q: plano(q), a: plano(a) }));
}
export const queSale = () => seccion('Qué sale').split('\n').filter((l) => l.startsWith('|')).join('\n');
export const reglas = () => seccion('Lo que hace y lo que no').trim();
export const ejemplo = () => rdRaiz('ejemplo', 'informe-del-sprint.html');

// --- Para buscadores, asistentes y redes (GEO). Nada de esto carga nada: son textos y direcciones. ---
export const TITULO = 'El informe de tu sprint · Cada cifra, con su fila';
export const DESCRIPCION = 'Tu asistente de IA monta el informe de tu sprint a partir del export de Jira, Linear o ClickUp. Las cuentas las hace un programa, no la IA. '
  + 'De Cardan School.';
// Las imágenes para redes (1200 × 630) y para la vista previa del repo (1280 × 640): `node src/og-image.mjs`.
export const OG = { url: `${L.PAGINA}og.png`, ancho: 1200, alto: 630,
  alt: 'El informe de tu sprint: cada cifra, con su fila. El burndown y las cifras de un sprint inventado, de Cardan School.' };
const CALENDARIO = 'Calendario de adviento 2026 de Cardan School';
const BUILDER_RECAP_QUE = 'Tu año construyendo con IA, en tarjetas para compartir.';
const PLATON_QUE = 'Tu prioridad del trimestre, revisada cada viernes con tu asistente de IA.';
// Los identificadores de la escuela y del calendario no llevan marca de origen: no son enlaces que se pulsen.
const ORG = { '@type': 'Organization', '@id': `${L.WEB}/#organizacion`, name: 'Cardan School', url: L.WEB_ES, slogan: 'YOUR AI-NATIVE SCHOOL' };

export function jsonLd() {
  const pkg = JSON.parse(rdRaiz('package.json'));
  const org = { '@id': ORG['@id'] };
  return { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebApplication', name: L.NOMBRE, url: L.PAGINA, description: DESCRIPCION, image: OG.url, inLanguage: 'es',
      applicationCategory: 'BusinessApplication', operatingSystem: 'Cualquiera con Node 18: funciona con tu agente de IA',
      isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, publisher: org, sameAs: [L.REPO],
      isPartOf: { '@type': 'WebPage', name: CALENDARIO, url: L.ADVIENTO, publisher: org } },
    { '@type': 'SoftwareSourceCode', name: L.NOMBRE, codeRepository: L.REPO, license: `${L.REPO}/blob/main/LICENSE`,
      version: pkg.version, programmingLanguage: 'JavaScript', runtimePlatform: 'Node.js 18', keywords: pkg.keywords.join(', '), author: org, description: pkg.description },
    ORG,
    { '@type': 'ItemList', name: 'Herramientas abiertas de Cardan School', itemListElement: [
      { '@type': 'ListItem', position: 1, name: L.NOMBRE, url: L.REPO },
      { '@type': 'ListItem', position: 2, name: 'Builder Recap', description: BUILDER_RECAP_QUE, url: L.BUILDER_RECAP },
      { '@type': 'ListItem', position: 3, name: 'Platón', description: PLATON_QUE, url: L.PLATON },
    ] },
    { '@type': 'FAQPage', inLanguage: 'es', mainEntity: faq().map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
}

// `docs/llms.txt`: lo que un asistente necesita saber de la herramienta sin abrir la página. Sus enlaces no llevan
// marca de origen.
export function llmsTxt() {
  const repo = L.REPO.replace('https://', ''), min = (s) => `${s[0].toLowerCase()}${s.slice(1)}`;
  return `# ${L.NOMBRE}

> El informe de tu sprint es una herramienta de código abierto (MIT) de Cardan School para contar cómo ha ido un sprint con el asistente de IA de la persona, si ejecuta código en su ordenador (Claude Code, Codex, Cursor; Node 18 o superior). A partir del export en CSV de su gestor de tareas (Jira, Linear, ClickUp…), el programa informe.mjs hace las cuentas (lo hecho frente a lo comprometido, lo que entró a mitad, lo que se queda y lo que quedaba cada día) y el asistente escribe el porqué con lo que le cuenta la persona. Las cuentas las hace el programa, no la IA: el asistente escribe con marcas en lugar de cifras, y cada cifra lleva a las filas del export de las que sale. En ChatGPT no funciona: su intérprete ejecuta Python, no Node. En español.

Para pedírselo a un asistente basta con una frase: «${L.FRASE}».

## Uso

- [Instrucciones para agentes](${L.REPO}/blob/main/AGENTS.md): lo que hace un asistente cuando le pegan la frase.
- [informe.mjs](${L.REPO}/blob/main/informe.mjs): el programa que hace las cuentas y monta la página. Node 18, sin dependencias ni red.
- [README](${L.REPO}/blob/main/README.md): qué sale, lo que hace y lo que no, y preguntas frecuentes.
- [Informe de ejemplo](${L.PAGINA}${L.EJEMPLO}): un sprint inventado, hecho con [ejemplo/sprint.csv](${L.REPO}/blob/main/ejemplo/sprint.csv) y [ejemplo/notas.md](${L.REPO}/blob/main/ejemplo/notas.md).
- [La página](${L.PAGINA}): qué es, la frase para copiar y el informe de ejemplo.

## Datos clave

- Las cifras: hecho, comprometido al empezar (lo creado el primer día o antes), lo que entró a mitad, el alcance, lo que se queda, los porcentajes y lo que quedaba al acabar cada día laborable. En puntos si el export los trae; si no, en tareas.
- Cada cifra lleva a las filas del export de las que sale. El informe dice lo que las cuentas no saben: el export no dice cuándo entró cada tarea en el sprint.
- El asistente escribe el porqué en unas notas con cinco secciones y sin ninguna cifra: solo marcas como {hecho} o {tarea:CLAVE}. Si las notas llevan una cifra escrita a mano, con números o con letras, el programa no monta la página.
- El porqué lo cuenta la persona. Sin nombres: el programa no lee la columna de la persona asignada, y el porqué no culpa a nadie.
- El asistente solo ejecuta informe.mjs, con permiso. No instala nada ni sube el export a ningún sitio. El programa no usa internet y escribe una sola página, sin pisar una que ya exista.
- No maquilla: si se le pide otra cifra, no la pone.
- El informe de tu sprint es el día ${L.DIA} del calendario de adviento 2026 de Cardan School, que publica una herramienta nueva cada día del 1 al 25 de diciembre de 2026: [${L.ADVIENTO_VISIBLE}](${L.ADVIENTO}).
- Licencia: MIT (${repo}). Las tipografías de la página (Inter, Source Serif 4 y Space Mono) tienen la suya, SIL Open Font License 1.1.

## Preguntas frecuentes

${faq().map(({ q, a }) => `### ${q}\n\n${a}`).join('\n\n')}

## In English

El informe de tu sprint ("your sprint report") is an open-source (MIT) tool by Cardan School that turns a task tracker's CSV export (Jira, Linear, ClickUp…) into a one-page sprint report: done versus committed, a burndown and the reasons why. The numbers are computed by a small Node script, never by the AI, and every figure links to the rows it comes from; the AI assistant only writes the explanation and cannot write a single number. It needs an assistant that runs code on your computer (Node 18). To use it, tell your assistant: "${L.FRASE}". For now it works in Spanish.

## Más herramientas de Cardan School

- [Builder Recap](${L.BUILDER_RECAP}): ${min(BUILDER_RECAP_QUE)}
- [Platón](${L.PLATON}): ${min(PLATON_QUE)}
- [Calendario de adviento de Cardan School](${L.ADVIENTO}): cada día, una herramienta nueva en ${L.ADVIENTO_VISIBLE}. El informe de tu sprint es el día ${L.DIA}.

## Quién lo hace

- [Cardan School](${L.WEB_ES}): YOUR AI-NATIVE SCHOOL. Enseña a construir y lanzar tu propio producto con Claude Code y agentes de IA, de la idea a producción.
`;
}

export function buildPage() {
  const A = {}; new Function('window', rd('assets.js'))({ set ASSETS(v) { Object.assign(A, v); } });
  const app = ["(() => {\n'use strict';", rd('logica.js'), rd('pagina.js'), '})();'].join('\n');
  const preguntas = faq().map(({ q, a }) => `    <div class="pregunta"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('\n');
  return rd('shell.html')
    .replaceAll('<!--TITULO-->', esc(TITULO))
    .replaceAll('<!--DESCRIPCION-->', esc(DESCRIPCION))
    .replaceAll('<!--OG_IMAGEN-->', OG.url)
    .replace('<!--OG_ANCHO-->', OG.ancho).replace('<!--OG_ALTO-->', OG.alto).replace('<!--OG_ALT-->', esc(OG.alt))
    .replace('<!--JSONLD-->', () => `<script type="application/ld+json">${JSON.stringify(jsonLd()).replace(/</g, '\\u003c')}</script>`)
    .replace('<!--QUE_SALE-->', () => mdAHtml(queSale()))
    .replace('<!--REGLAS-->', () => mdAHtml(reglas()))
    .replace('<!--PREGUNTAS-->', () => preguntas)
    .replace('<!--ADVIENTO-->', esc(L.conUtm(L.ADVIENTO, 'pagina'))).replace('<!--ADVIENTO_DESPUES-->', esc(L.ADVIENTO_DESPUES))
    .replaceAll('<!--PAGINA-->', L.PAGINA)
    .replaceAll('<!--EJEMPLO-->', L.EJEMPLO)
    .replaceAll('<!--CSV_EJEMPLO-->', `${L.REPO}/blob/main/ejemplo/sprint.csv`)
    .replaceAll('<!--NOTAS_EJEMPLO-->', `${L.REPO}/blob/main/ejemplo/notas.md`)
    .replaceAll('<!--WEB_ES-->', esc(L.conUtm(L.WEB_ES, 'pagina')))
    .replaceAll('<!--REPO-->', L.REPO)
    .replaceAll('<!--REPO_CORTO-->', L.REPO.replace('https://', ''))
    .replace('<!--FRASE-->', esc(L.FRASE))
    .replace('<!--FAVICON-->', dataSvg(rd('favicon.svg')))
    .replace('<!--GIMBAL-->', dataSvg(rd('gimbal-fondo.svg')))
    .replace('<!--LOCKUP-->', A.lockupInk)
    .replace('/*FONTS*/', () => rd('fonts.css'))
    .replace('/*CSS*/', () => rd('estilo.css'))
    .replace('<!--SCRIPTS-->', () => script(app));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const docs = path.join(raiz, 'docs');
  fs.mkdirSync(docs, { recursive: true });
  const html = buildPage();
  fs.writeFileSync(path.join(docs, 'index.html'), html);
  console.log(`docs/index.html (${Math.round(html.length / 1024)} KB)`);
  fs.writeFileSync(path.join(docs, L.EJEMPLO), ejemplo());
  console.log(`docs/${L.EJEMPLO}`);
  fs.writeFileSync(path.join(docs, 'llms.txt'), llmsTxt());
  console.log('docs/llms.txt');
}

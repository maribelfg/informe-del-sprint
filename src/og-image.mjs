// Dibuja las dos imágenes que no salen de la página: `docs/og.png` (1200 × 630, la que enseñan las redes y los
// buscadores al enlazar la página) y `docs/img/repo.png` (1280 × 640, la vista previa del repo en GitHub, que se
// sube a mano en Ajustes). Las dos llevan las cifras y el burndown del sprint de `ejemplo/`, calculados con
// `informe.mjs`: si el ejemplo cambia, la imagen cambia con él.
// Sin dependencias: monta una página con las tipografías y los logos del repo y la fotografía con el Chrome (o
// Edge) del equipo en modo headless. Solo hace falta volver a lanzarlo si cambia el texto, la marca o el ejemplo:
//   node src/og-image.mjs            (o CHROME=<ruta al navegador> node src/og-image.mjs)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { calcular } from '../informe.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const rd = (f) => fs.readFileSync(path.join(here, 'app', f), 'utf8');
const docs = path.join(here, '..', 'docs');
const ASSETS = new Function('window', rd('assets.js') + '; return window.ASSETS;')({});
const b64 = (buf, tipo) => `data:${tipo};base64,${Buffer.from(buf).toString('base64')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Los colores de la página (`estilo.css`): papel, tinta y un solo acento.
const TINTA = '#1A1714', PAPEL = '#F2EDE6', BLANCO = '#FFFFFF', APAGADO = '#6B6560', RAYA = '#DCD4C9', ACENTO = '#C4693A';
const gimbal = b64(rd('gimbal-fondo.svg').replace(/color="[^"]+"/, `color="${ACENTO}"`), 'image/svg+xml');

// Las cifras del ejemplo, del propio programa (las fechas son las del sprint de ejemplo).
export const FECHAS = { inicio: '2026-11-16', fin: '2026-11-27' };
const datos = calcular(fs.readFileSync(path.join(here, '..', 'ejemplo', 'sprint.csv'), 'utf8'), FECHAS);
const C = datos.cifras;
const pts = [datos.burndown.inicio, ...datos.burndown.dias.map((d) => d.quedaba)];
const max = Math.max(...datos.burndown.dias.map((d) => d.alcance), datos.burndown.inicio);
const linea = (vals, w, h) => vals.map((v, i) => `${i ? 'L' : 'M'}${((i * w) / (vals.length - 1)).toFixed(1)},${(h * (1 - v / max)).toFixed(1)}`).join(' ');

// `k` escala todo desde el lienzo de 1200 × 630.
const html = (w, h) => { const k = w / 1200, px = (n) => `${Math.round(n * k)}px`; const gw = Math.round(356 * k), gh = Math.round(110 * k); return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${rd('fonts.css')}
*{margin:0;box-sizing:border-box}
html,body{width:${w}px;height:${h}px;overflow:hidden;background:${PAPEL}}
.c{position:relative;width:${w}px;height:${h}px;padding:${px(52)} ${px(72)};color:${TINTA};font-family:Inter,sans-serif;overflow:hidden;
  background-image:linear-gradient(rgba(26,23,20,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(26,23,20,.045) 1px,transparent 1px);background-size:${px(72)} ${px(72)}}
.bg{position:absolute;width:${px(760)};height:${px(760)};right:${px(-270)};top:${px(-40)};opacity:.07}
.mk{position:absolute;width:${px(34)};height:${px(34)};border-color:rgba(26,23,20,.35);border-style:solid;border-width:0}
.tl{top:${px(24)};left:${px(24)};border-top-width:1px;border-left-width:1px}.tr{top:${px(24)};right:${px(24)};border-top-width:1px;border-right-width:1px}
.bl{bottom:${px(24)};left:${px(24)};border-bottom-width:1px;border-left-width:1px}.br{bottom:${px(24)};right:${px(24)};border-bottom-width:1px;border-right-width:1px}
header img{position:relative;height:${px(34)}}
.mono{position:relative;margin-top:${px(58)};font-family:"Space Mono",monospace;font-size:${px(16)};letter-spacing:.18em;text-transform:uppercase;color:${APAGADO}}
h1{position:relative;margin-top:${px(18)};font-family:"Source Serif 4",serif;font-weight:700;font-size:${px(62)};line-height:1.06;letter-spacing:-.01em;max-width:${px(520)}}
h1 em{font-style:normal;color:${ACENTO}}
p.sub{position:relative;margin-top:${px(24)};font-size:${px(22)};line-height:1.4;color:${APAGADO};max-width:${px(500)}}
.url{position:absolute;left:${px(72)};bottom:${px(50)};font-family:"Space Mono",monospace;font-weight:700;font-size:${px(18)};letter-spacing:.06em;color:${ACENTO}}
.hoja{position:absolute;right:${px(84)};top:${px(64)};width:${px(420)};padding:${px(26)} ${px(30)} ${px(22)};border:1px solid ${RAYA};background:${BLANCO}}
.hoja .r{font-family:"Space Mono",monospace;font-size:${px(11.5)};letter-spacing:.14em;text-transform:uppercase;color:${APAGADO}}
.hoja .t{margin-top:${px(6)};font-family:"Source Serif 4",serif;font-weight:700;font-size:${px(22)}}
.hoja .grande{margin:${px(12)} 0 ${px(2)};font-family:"Source Serif 4",serif;font-weight:700;font-size:${px(38)};color:${ACENTO}}
.hoja .de{font-size:${px(14.5)};color:${APAGADO}}
.hoja svg{display:block;margin:${px(16)} 0 ${px(12)};overflow:visible}
.hoja .fila{display:grid;grid-template-columns:1fr 1fr;gap:${px(8)};border-top:1px solid ${RAYA};padding-top:${px(10)};font-size:${px(13.5)};color:${APAGADO}}
.hoja .fila b{display:block;font-weight:600;font-size:${px(17)};color:${TINTA}}
.hoja .inv{margin-top:${px(10)};font-family:"Space Mono",monospace;font-size:${px(10.5)};letter-spacing:.06em;color:${APAGADO}}
</style></head><body><div class="c">
<img class="bg" src="${gimbal}" alt="">
<i class="mk tl"></i><i class="mk tr"></i><i class="mk bl"></i><i class="mk br"></i>
<header><img src="${ASSETS.lockupInk}" alt="Cardan School"></header>
<p class="mono">El informe de tu sprint</p>
<h1>Cada cifra, <em>con su fila.</em></h1>
<p class="sub">Las cuentas las hace un programa, no la IA. Tu asistente escribe el porqué.</p>
<span class="url">www.cardanschool.com</span>
<div class="hoja">
  <p class="r">Informe de ejemplo</p>
  <p class="t">${esc(datos.nombre)}</p>
  <p class="grande">${esc(C.hecho.texto)}</p>
  <p class="de">de ${esc(C.alcance.texto)} · ${esc(C.porcentaje.texto)}</p>
  <svg width="${gw}" height="${gh}" viewBox="0 0 ${gw} ${gh}"><path d="${linea([datos.burndown.inicio, 0], gw, gh)}" fill="none" stroke="${APAGADO}" stroke-dasharray="5 5" stroke-width="1.5"/><path d="${linea(pts, gw, gh)}" fill="none" stroke="${ACENTO}" stroke-width="3"/></svg>
  <div class="fila"><span>Comprometido<b>${esc(C.comprometido.texto)}</b></span><span>Entró a mitad<b>${esc(C.anadido.texto)}</b></span></div>
  <p class="inv">Sprint inventado</p>
</div>
</div></body></html>`; };

const browsers = [process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const browser = browsers.find((b) => b && fs.existsSync(b));
  if (!browser) { console.error('No encuentro Chrome ni Edge: pásame la ruta con CHROME=<ruta>.'); process.exit(1); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-og-'));
  fs.mkdirSync(path.join(docs, 'img'), { recursive: true });
  for (const [w, h, out] of [[1200, 630, path.join(docs, 'og.png')], [1280, 640, path.join(docs, 'img', 'repo.png')]]) {
    const page = path.join(dir, `${w}.html`);
    fs.writeFileSync(page, html(w, h));
    execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      `--window-size=${w},${h}`, '--virtual-time-budget=3000', `--user-data-dir=${path.join(dir, 'perfil')}`,
      `--screenshot=${out}`, 'file:///' + page.replace(/\\/g, '/')], { stdio: 'ignore' });
    console.log(`${w} × ${h} → ${path.relative(path.join(here, '..'), out)}`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

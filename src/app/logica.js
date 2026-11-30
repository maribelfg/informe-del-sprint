// Lo que comparten la página y su montaje (Node): las direcciones, la frase, la marca de origen de los enlaces a la
// web de la escuela y la línea del calendario de adviento.
// No es un módulo: `src/build.mjs` lo junta con `pagina.js` y también lo carga para los tests.
const NOMBRE = 'El informe de tu sprint';
const REPO = 'https://github.com/CardanSchool/informe-del-sprint';
const PAGINA = 'https://cardanschool.github.io/informe-del-sprint/';
const FRASE = 'Haz el informe de mi sprint siguiendo github.com/CardanSchool/informe-del-sprint';
// El informe de ejemplo, al lado de la página: se ve dentro de ella y se abre aparte.
const EJEMPLO = 'ejemplo.html';

// La web de la escuela. La raíz sola acaba en la versión en inglés: lo que se enlaza es `/es` o una página concreta.
const WEB = 'https://www.cardanschool.com';
const WEB_ES = `${WEB}/es`;
const ADVIENTO = `${WEB}/adviento`;
const ADVIENTO_VISIBLE = 'www.cardanschool.com/adviento';

// Todo enlace que alguien puede pulsar hacia la web de la escuela dice de dónde viene: `medio` es `readme`, `pagina`
// o `asistente` (lo que escribe el asistente en su mensaje). El pie del informe va como texto, sin enlace: se reenvía
// dentro de la empresa. No la llevan las direcciones que solo identifican (canonical, og:url, datos estructurados)
// ni `llms.txt`.
const UTM_ORIGEN = 'informe-del-sprint';
const UTM_CAMPANA = 'adviento-2026';
const UTM_MEDIOS = ['readme', 'pagina', 'asistente'];
// El temario del curso «Git, GitHub y Second Brain», que AGENTS.md cita una vez al acompañar un pull request.
const TEMARIO_GIT = `${WEB_ES}/full-path-landing#temario`;
function conUtm(url, medio) {
  if (!UTM_MEDIOS.includes(medio)) throw new Error(`Medio desconocido: ${medio}`);
  if (url !== WEB_ES && url !== ADVIENTO && url !== TEMARIO_GIT) throw new Error(`A la web se enlaza con /es o con /adviento, no con ${url}`);
  const [base, ancla] = url.split('#');
  return `${base}?utm_source=${UTM_ORIGEN}&utm_medium=${medio}&utm_campaign=${UTM_CAMPANA}${ancla ? `#${ancla}` : ''}`;
}

// Lo que se enlaza además de la escuela y del repo: las otras dos herramientas abiertas, que ya son públicas.
const BUILDER_RECAP = 'https://github.com/CardanSchool/builder-recap';
const PLATON = 'https://github.com/CardanSchool/platon';
// El día del calendario: si cambia, se cambia solo aquí (el README, AGENTS.md y llms.txt los vigilan los tests).
const DIA = 16;
const ADVIENTO_DURANTE = `Día ${DIA} del calendario de adviento de Cardan School: cada día, una herramienta nueva en`;
const ADVIENTO_DESPUES = 'Forma parte del calendario de adviento 2026 de Cardan School';

// Mientras dura el calendario (hasta el 25/12/2026), «Día 16 del calendario…»; desde el 26, el texto que no caduca.
function lineaAdviento(hoy) {
  const durante = hoy.a * 10000 + hoy.m * 100 + hoy.d <= 20261225;
  return durante ? { durante, texto: `${ADVIENTO_DURANTE} `, enlace: ADVIENTO_VISIBLE } : { durante, texto: '', enlace: ADVIENTO_DESPUES };
}
const hoyLocal = () => { const d = new Date(); return { a: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; };

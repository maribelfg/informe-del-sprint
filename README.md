# El informe de tu sprint · Cada cifra, con su fila

**Una herramienta abierta de [Cardan School](https://www.cardanschool.com/es?utm_source=informe-del-sprint&utm_medium=readme&utm_campaign=adviento-2026) · YOUR AI-NATIVE SCHOOL.**

Acaba el sprint y toca contar cómo ha ido: lo hecho frente a lo comprometido, lo que entró a mitad y por qué se
quedó lo que se quedó. El informe de tu sprint lo monta tu asistente de IA a partir del export de tu gestor de
tareas (Jira, Linear, ClickUp…), con una regla: **las cuentas las hace un programa, no la IA**, y cada cifra lleva
a las filas del export de las que sale.

Pega esto en Claude Code, Codex, Cursor o el agente que uses en tu ordenador:

```
Haz el informe de mi sprint siguiendo github.com/CardanSchool/informe-del-sprint
```

Tu asistente tiene que poder ejecutar código (Node 18 o superior). En ChatGPT no funciona: su intérprete ejecuta
Python, no Node.

La página, con un informe de ejemplo: [cardanschool.github.io/informe-del-sprint](https://cardanschool.github.io/informe-del-sprint/).

**In English.** El informe de tu sprint («your sprint report») turns your task tracker's CSV export into a one-page
sprint report: done versus committed, a burndown and the reasons why. The numbers are computed by a small Node
script, never by the AI, and every figure links to the rows it comes from. Your AI assistant only writes the
explanation, and it cannot write a single number. For now it works in Spanish.

## Qué sale

Una página, en un solo archivo HTML:

| | |
|---|---|
| **En una frase** | Lo hecho frente al alcance y el porqué principal |
| **Las cifras** | Hecho, comprometido al empezar, lo que entró a mitad y lo que se queda, en puntos o en tareas |
| **Lo que quedaba cada día** | El burndown, frente al ritmo constante desde lo comprometido |
| **El porqué** | Qué se terminó, qué se quedó y por qué, lo que entró a mitad y una decisión para el siguiente |
| **De dónde sale cada cifra** | Cada cifra, cómo se calcula y sus filas del export |

Hay uno completo, de un sprint inventado, en [`ejemplo/informe-del-sprint.html`](ejemplo/informe-del-sprint.html),
hecho con [`ejemplo/sprint.csv`](ejemplo/sprint.csv) y las notas de [`ejemplo/notas.md`](ejemplo/notas.md).

## Lo que hace y lo que no

- **Las cuentas, el programa.** `informe.mjs` lee el export y saca cada cifra con sus filas. Tu asistente no suma
  ni calcula porcentajes: escribe el porqué con marcas como `{hecho}` en lugar de cifras, y si escribe una cifra a
  mano, el programa no monta la página.
- **El porqué, tú.** Tu asistente te pregunta lo que el export no dice: por qué se quedó lo que se quedó y qué
  decidir para el siguiente sprint.
- **Nadie con nombre.** El programa no lee la columna de quién tiene cada tarea, y el porqué no culpa a nadie.
- **Solo ejecuta su programa**, con tu permiso: sin instalar nada y sin internet. Escribe una sola página.

Lo que estas cuentas no saben: el export dice cuándo se creó cada tarea, no cuándo entró en el sprint. Una tarea
antigua que se metió a mitad cuenta como comprometida al empezar; el informe lo avisa.

## Preguntas frecuentes

**¿Qué es El informe de tu sprint?**
Una herramienta abierta de Cardan School, de código abierto y con licencia MIT, para contar cómo ha ido un sprint
con el asistente de IA que ya usas. A partir del export de tu gestor de tareas, te da una página con lo hecho
frente a lo comprometido, lo que quedaba cada día y el porqué, y cada cifra lleva a las filas de las que sale.

**¿Con qué asistentes funciona?**
Con un agente que ejecute código en tu ordenador: Claude Code, Codex o Cursor, con Node 18 o superior. Le pegas
la frase «Haz el informe de mi sprint siguiendo github.com/CardanSchool/informe-del-sprint». En ChatGPT no
funciona: su intérprete ejecuta Python, no Node. Si tu asistente no puede ejecutar código, te lo dice y para: no
hace las cuentas a mano.

**¿De dónde saca los datos?**
Del export de tu gestor de tareas: la lista de tareas del sprint en CSV, con todas las columnas, sacada de Jira,
Linear, ClickUp u otro. Le dices dónde está el archivo y el primer y el último día del sprint. Si no encuentra una
columna o el export trae varios sprints, te pregunta.

**¿Por qué las cuentas las hace un programa y no la IA?**
Para que cada cifra sea de fiar y se pueda comprobar. Las cuentas las hace informe.mjs, y cada cifra lleva a las
filas del export de las que sale. Tu asistente solo escribe el porqué, con marcas en lugar de cifras: si escribe
una cifra a mano, con números o con letras, el programa no monta la página.

**¿Qué cuenta como comprometido?**
Lo que ya estaba creado el primer día del sprint. El export dice cuándo se creó cada tarea, no cuándo entró en el
sprint, así que una tarea antigua que se metió a mitad cuenta como comprometida al empezar. El informe lo avisa en
«Lo que estas cuentas no saben».

**¿Puedo pedirle que ponga otra cifra?**
No. Si le pides que algo cuente como hecho sin estarlo, o que el informe diga otra cifra, no lo hace y te dice
por qué: el informe va con tu nombre. Si de verdad hay más hecho, se cambia en tu gestor, se vuelve a exportar y se
rehace.

**¿Sale el nombre de alguien?**
No. El programa no lee la columna de quién tiene cada tarea, y el porqué cuenta hechos y decisiones, sin culpar a
nadie. Sí lleva los títulos de las tareas tal como están en tu gestor: antes de enviar el informe fuera del
equipo, míralos.

**¿Qué ejecuta en mi ordenador?**
Solo informe.mjs, y antes te dice qué hace y espera tu sí. No instala nada, no usa internet y no sube tu export a
ningún sitio. Escribe una sola página, y si ya existe un archivo con ese nombre, no lo pisa.

## Para quien quiera tocarlo

El producto son [`AGENTS.md`](AGENTS.md) (lo que hace el asistente) e [`informe.mjs`](informe.mjs) (las cuentas y
la página). En tu equipo no se instala nada.

```
npm run build   # regenera docs/ (la página de la herramienta, el informe de ejemplo y llms.txt)
npm test        # sin dependencias ni red; Node 18 o superior
```

- `ejemplo/`: un sprint inventado. Los tests rehacen su informe con `informe.mjs` y comprueban que sale igual, que
  las cuentas son las que se hicieron a mano, que el informe no lleva ningún nombre de la columna de personas y que
  unas notas con una cifra escrita a mano no pasan.
- `src/`: la página de `docs/` (un solo HTML, sin nada externo, con el informe de ejemplo al lado). Las preguntas
  frecuentes de la página y de `docs/llms.txt` salen de este README. `node src/og-image.mjs` dibuja las imágenes de
  los enlaces.
- `test/`: además, los textos de la marca, que nada carga nada de fuera y que cada enlace a la web de la escuela
  dice de dónde viene.

Si cambias `AGENTS.md`, vuelve a probar la frase con un export inventado, en una carpeta falsa.

## Proponer una mejora

Si al usarlo echas algo en falta, propón el cambio con un *pull request*. Si no lo has hecho nunca, pega en tu
asistente «Quiero proponer una mejora a El informe de tu sprint» y te acompaña paso a paso. Qué se acepta, en
[`CONTRIBUTING.md`](CONTRIBUTING.md).

## Licencia

Código con licencia [MIT](LICENSE). Hecho por [Cardan School](https://www.cardanschool.com/es?utm_source=informe-del-sprint&utm_medium=readme&utm_campaign=adviento-2026).
Las tipografías de la página (Inter, Source Serif 4 y Space Mono) tienen la suya, SIL Open Font License 1.1
([`licenses/`](licenses/)). Los logos de Cardan School no entran en la licencia.

## Más herramientas de Cardan School

- [Builder Recap](https://github.com/CardanSchool/builder-recap): tu año construyendo con IA, en tarjetas para
  compartir.
- [Platón](https://github.com/CardanSchool/platon): tu prioridad del trimestre, revisada cada viernes con tu
  asistente de IA.
- El calendario de adviento de Cardan School: El informe de tu sprint es el día 14. Cada día, una herramienta nueva
  en [www.cardanschool.com/adviento](https://www.cardanschool.com/adviento?utm_source=informe-del-sprint&utm_medium=readme&utm_campaign=adviento-2026).

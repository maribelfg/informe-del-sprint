# Proponer una mejora

El informe de tu sprint es de código abierto y se puede mejorar con un *pull request*. Si no lo has hecho nunca,
pega en tu asistente «Quiero proponer una mejora a El informe de tu sprint»: `AGENTS.md` le dice cómo prepararlo
contigo, paso a paso, sin enviar nada sin tu OK.

## Qué se acepta

- **Arreglos:** una cuenta que sale mal, un export que no lee, una fecha que entiende mal. Cuenta cómo pasó y de qué
  gestor de tareas es el export, con un ejemplo inventado, nunca el tuyo.
- **Textos más claros:** en `AGENTS.md`, en el README o en la página.
- **Casos que faltan:** un gestor, una columna o un estado que el programa no reconoce, con su test.

## Qué no

- Cambios que rompan el formato (las secciones de las notas, el JSON del programa) o que dejen al asistente hacer
  cuentas o escribir cifras a mano.
- Dependencias, internet o código que escriba fuera de la página que se le pide: `informe.mjs` solo usa `node:fs`,
  `node:path` y `node:url`.
- Datos de nadie: ni exports reales, ni nombres de personas, equipos o clientes.

## Cómo

1. Una copia del repo en tu cuenta (*fork*) y una rama con un nombre que diga el cambio.
2. El cambio. Si tocas `informe.mjs`, rehaz el informe de ejemplo: borra `ejemplo/informe-del-sprint.html` (el
   programa no pisa un archivo) y, dentro de `ejemplo/`,
   `node ../informe.mjs sprint.csv --inicio 2026-11-16 --fin 2026-11-27 --notas notas.md --salida informe-del-sprint.html`.
   Si tocas `src/`, el README o el ejemplo, `npm run build`. Antes de enviarlo, `npm test` (sin dependencias, Node 18
   o superior).
3. El *pull request*, con qué cambia y por qué.

Los revisa Cardan School. Un fallo de seguridad no va en un *pull request* ni en un issue: mira `SECURITY.md`.

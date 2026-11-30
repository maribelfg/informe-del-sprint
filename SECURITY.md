# Seguridad

Si encuentras un fallo de seguridad (por ejemplo, una forma de que `informe.mjs` lea o escriba algo que no debe, de
que el asistente que sigue estas instrucciones ejecute otra cosa o envíe el export de quien lo usa), **no abras un
issue público**. Usa «Report a vulnerability» en la pestaña Security de este repositorio: el informe nos llega solo
a nosotros.

Lo que la herramienta promete, y que está escrito como tests:

- En el equipo de quien la usa solo se ejecuta `informe.mjs`, con su permiso. No tiene dependencias, solo usa los
  módulos `node:fs`, `node:path` y `node:url`, no usa internet, lee el CSV que se le pasa y escribe una sola página,
  sin pisar un archivo que ya exista. El código de `src/` solo monta la página de `docs/`.
- No lee la columna de la persona asignada: el informe no nombra a nadie.
- Lo que viene del CSV y de las notas se escribe en la página como texto, nunca como HTML.
- Las cifras las calcula el programa; unas notas con una cifra escrita a mano no se montan.
- Ningún export ni informe de quien la usa entra en este repo.

Respondemos en cuanto podamos y te contamos qué vamos a hacer.

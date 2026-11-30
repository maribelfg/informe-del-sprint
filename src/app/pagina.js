// La página: copiar la frase y la línea del calendario de adviento. No lee ni envía nada.
const $ = (id) => document.getElementById(id);

// Copiar la frase. Si el navegador no deja escribir en el portapapeles, la deja seleccionada para copiarla a mano.
for (const b of document.querySelectorAll('[data-copiar]')) {
  b.addEventListener('click', () => {
    const origen = $(b.dataset.copiar);
    const hecho = () => { b.textContent = 'Copiada'; setTimeout(() => { b.textContent = 'Copiar'; }, 1600); };
    const seleccionar = () => { const r = document.createRange(); r.selectNodeContents(origen); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
    if (navigator.clipboard) navigator.clipboard.writeText(origen.textContent).then(hecho, seleccionar);
    else seleccionar();
  });
}

// El pie: mientras dura el calendario de adviento, «Día 16 del calendario…»; después se queda el texto fijo.
const adviento = lineaAdviento(hoyLocal());
if (adviento.durante) {
  const p = $('adviento'), a = p.querySelector('a');
  a.textContent = adviento.enlace; p.textContent = adviento.texto; p.append(a, '.');
}

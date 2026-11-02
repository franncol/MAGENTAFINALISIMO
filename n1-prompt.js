/*
  Canal TEXTO (canales.html): el prompt se escribe con el mismo efecto que la pantalla de bienvenida (escritura.js:
  letra por letra con el glitch RGB). Es un texto corrido; las palabras clave se resaltan al empezar a escribirse y
  su etiqueta aparece cuando terminan.
  consola.js llama a window.escribirPrompt() cuando la pestaña TEXTO queda a la vista y a window.cancelarPrompt() cuando
  se cambia de pestaña: si todavía se estaba escribiendo, la escritura se corta y el texto vuelve a su estado inicial
  (así nunca se sigue escribiendo por debajo de las otras pestañas).
*/
(() => {
  'use strict';
  const VEL = 34;   // ms por letra
  let linea = null;         // línea de tiempo de la escritura en curso
  let terminado = false;
  let original = null;      // contenido del texto antes de empezar a escribir

  const contenedor = () => document.querySelector('.n1h-prompt');

  function escribirPrompt() {
    const cont = contenedor();
    if (!cont || !window.Escritura || cont.dataset.escrito) return;      // ya escrito o escribiéndose
    cont.dataset.escrito = '1';
    terminado = false;
    const txt = cont.querySelector('.txt');
    original = txt ? txt.innerHTML : null;

    const segs = [...cont.querySelectorAll('.seg')];
    const cursor = cont.querySelector('.cursor');
    const items = segs.map((el, k) => ({
      el,
      ms: VEL,
      alEmpezar: () => { if (el.classList.contains('kw')) el.classList.add('on'); },
      alTerminar: () => {
        if (el.classList.contains('kw')) el.classList.add('hecho');
        if (k === segs.length - 1) { if (cursor) cursor.classList.add('on'); terminado = true; }
      },
    }));
    linea = window.Escritura.escribir(items, { arranque: 0.45, pausa: 0 });
    if (!linea) terminado = true;      // sin animaciones (movimiento reducido): ya quedó escrito
  }

  // Corta la escritura si sigue en curso y deja el texto como estaba antes de empezar; si ya terminó, no toca nada.
  function cancelarPrompt() {
    const cont = contenedor();
    if (!cont || !cont.dataset.escrito || terminado) return;
    if (linea) { linea.kill(); linea = null; }
    const txt = cont.querySelector('.txt');
    if (txt && original != null) txt.innerHTML = original;
    const cursor = cont.querySelector('.cursor');
    if (cursor) cursor.classList.remove('on');
    cont.querySelectorAll('.kw').forEach((k) => k.classList.remove('on', 'hecho'));
    delete cont.dataset.escrito;
  }

  window.escribirPrompt = escribirPrompt;
  window.cancelarPrompt = cancelarPrompt;
})();

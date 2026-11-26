/*
  CONSOLA (contenedor) — habla con el Arduino por USB y se lo pasa a la pantalla que se está mostrando.

  Por qué existe: la conexión USB (Web Serial) se corta cada vez que el navegador cambia de página, y
  tu infografía son muchos HTML separados. Acá la conexión vive UNA sola vez, y las pantallas se
  muestran dentro de un iframe. Cada pantalla (consola.js) recibe los mensajes del Arduino y manda
  de vuelta qué LEDs prender.

  Mensajes del Arduino -> pantalla:  { fuente:'consola', tipo:'evento', nombre:'JACK', valor:2 }
  Pantalla -> contenedor:            { fuente:'pagina',  tipo:'hola' }  /  { tipo:'leds', modos:{JACK:'T',...} }
*/
(() => {
  'use strict';

  const BAUDIOS = 115200;
  const ESPERA_ARRANQUE_MS = 3000;   // si no llega "LISTO" (placa que no se reinicia), seguimos igual
  const LEDS = ['JACK', 'PERILLA', 'SLIDER', 'PIANO'];

  const $ = (id) => document.getElementById(id);
  const iframe = $('pantalla');
  const btnConectar = $('btn-conectar');
  const btnChip = $('btn-chip');
  const btnDesconectar = $('btn-desconectar');
  const aviso = $('aviso');
  const monitor = $('monitor');

  const estado = { conectado: false, listo: false, jack: null, fader: null, presencia: null };
  let ledDeseado = { JACK: '0', PERILLA: '0', SLIDER: '0', PIANO: '0' };
  let ledPagina = Object.assign({}, ledDeseado);   // lo que pide la pantalla (con el aviso de cable puesto, ledDeseado es otra cosa)
  let ledEnviado = {};

  // Pantallas "adentro de un núcleo": ahí un cable desenchufado es un aviso. Las de cambio de cable (progreso, progreso-2),
  // el tutorial, la portada, el final y los cierres no figuran: ahí enchufar y desenchufar es parte del recorrido.
  const PANTALLAS_NUCLEO = new Set([
    'como-funciona', 'n1-magenta', 'modelo', 'canales', 'motor', 'grafico',                                             // núcleo 1
    'como-interactua', 'interactua', 'apps', 'ahora-te-toca', 'genie-info', 'piano-genie', 'ai-duet',                  // núcleo 2
    'ponete-a-prueba', 'magenta-practica-1', 'magenta-practica-2', 'quiz-aviso', 'quiz-intro', 'quiz', 'cierre-1',     // núcleo 3
    'crea-tu-musica', 'elegi-cancion', 'crea-cancion',
  ]);
  const CONFIRMA_CABLE_MS = 300;      // el cable tiene que seguir afuera este tiempo para mostrar el aviso (filtra un rebote del contacto)

  let puerto = null, lector = null, escritor = null;
  let colaEscritura = Promise.resolve();
  let timerArranque = null;
  let cerrando = false;               // true mientras el usuario desconecta a mano
  const codificar = new TextEncoder();

  // ---------- utilidades de pantalla ----------
  const log = (txt) => {
    const lineas = monitor.textContent ? monitor.textContent.split('\n') : [];
    lineas.push(txt);
    monitor.textContent = lineas.slice(-60).join('\n');
    monitor.scrollTop = monitor.scrollHeight;
  };
  const decir = (txt) => { aviso.textContent = txt || ''; aviso.hidden = !txt; };
  const pantalla = () => iframe.contentWindow;
  const mandar = (msg) => { try { pantalla().postMessage({ fuente: 'consola', ...msg }, '*'); } catch (e) { /* iframe cambiando */ } };
  const enfocar = () => { try { btnConectar.blur(); iframe.focus(); pantalla().focus(); } catch (e) { /* nada */ } };

  function pintar() {
    btnConectar.hidden = estado.conectado;
    btnChip.hidden = !estado.conectado;
    btnDesconectar.hidden = !estado.conectado || monitor.hidden;
  }

  // ---------- escritura hacia el Arduino ----------
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  function enviar(texto) {
    if (!escritor) return;
    const w = escritor;
    colaEscritura = colaEscritura
      .then(() => w.write(codificar.encode(texto + '\n')))
      .then(() => esperar(25))          // el Arduino UNO tiene un buffer chico: espaciamos los comandos
      .catch(() => {});
    log('→ ' + texto);
  }

  // ---------- aviso de cable desconectado ----------
  // La pantalla de adentro NO se toca: queda congelada atrás (inert, sin eventos del tablero) y al volver a enchufar sigue donde estaba.
  const cableEl = $('cable');
  const cableLienzo = $('cable-lienzo');
  let avisoCable = false, timerCable = null;
  const paginaActual = () => {
    try { return iframe.contentWindow.location.pathname.split('/').pop().replace(/\.html$/i, '') || 'index'; } catch (e) { return ''; }
  };
  function ajustarCable() {      // lienzo de 1920x1080 escalado y centrado, igual que stage.js
    const escala = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    cableLienzo.style.transform = `translate(${(window.innerWidth - 1920 * escala) / 2}px, ${(window.innerHeight - 1080 * escala) / 2}px) scale(${escala})`;
  }
  function aplicarLeds() {      // con el aviso solo titila el LED del jack; al volver, vuelven los de la pantalla
    for (const l of LEDS) ledDeseado[l] = avisoCable ? (l === 'JACK' ? 'T' : '0') : ledPagina[l];
    sincronizarLeds();
  }
  function revisarCable() {
    const debe = estado.conectado && estado.jack === 0 && PANTALLAS_NUCLEO.has(paginaActual());
    if (debe === avisoCable) { clearTimeout(timerCable); timerCable = null; return; }
    if (debe) {      // mostrarlo recién si sigue afuera pasado un instante
      if (timerCable) return;
      timerCable = setTimeout(() => { timerCable = null; revisarCable2(); }, CONFIRMA_CABLE_MS);
      return;
    }
    revisarCable2();
  }
  function revisarCable2() {
    const debe = estado.conectado && estado.jack === 0 && PANTALLAS_NUCLEO.has(paginaActual());
    if (debe === avisoCable) return;
    avisoCable = debe;
    cableEl.hidden = !debe;
    iframe.inert = debe;
    if (debe) ajustarCable(); else enfocar();
    aplicarLeds();
  }
  window.addEventListener('resize', ajustarCable);
  setInterval(revisarCable, 500);      // por si la pantalla de adentro cambia sin recargar

  function sincronizarLeds() {
    if (!estado.listo) return;
    for (const l of LEDS) {
      if (ledEnviado[l] !== ledDeseado[l]) {
        ledEnviado[l] = ledDeseado[l];
        enviar(`LED:${l}:${ledDeseado[l]}`);
      }
    }
  }

  // ---------- lectura desde el Arduino ----------
  function procesarLinea(crudo) {
    const txt = crudo.trim();
    if (!txt) return;
    log('← ' + txt);
    const i = txt.indexOf(':');
    const nombre = (i < 0 ? txt : txt.slice(0, i)).toUpperCase();
    const textoValor = i < 0 ? '' : txt.slice(i + 1);
    const numero = Number(textoValor);
    const valor = textoValor !== '' && !Number.isNaN(numero) ? numero : textoValor;

    if (nombre === 'LISTO') {
      clearTimeout(timerArranque);
      estado.listo = true;
      ledEnviado = {};                 // la placa se reinició: no tiene ningún LED prendido
      sincronizarLeds();
    } else if (nombre === 'JACK') estado.jack = valor;
    else if (nombre === 'FADER') estado.fader = valor;
    else if (nombre === 'PRESENCIA') estado.presencia = valor;

    revisarCable();
    if (avisoCable && nombre !== 'JACK') return;      // con el aviso puesto la pantalla de atrás no recibe perilla, botones ni deslizante
    mandar({ tipo: 'evento', nombre, valor, linea: txt });
  }

  async function bucleLectura(p) {
    const decodificar = new TextDecoder();
    let resto = '';
    try {
      while (p.readable && !cerrando) {
        lector = p.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await lector.read();
            if (done) break;
            resto += decodificar.decode(value, { stream: true });
            let m;
            while ((m = resto.match(/\r?\n/))) {
              procesarLinea(resto.slice(0, m.index));
              resto = resto.slice(m.index + m[0].length);
            }
            if (resto.length > 200) resto = '';   // basura sin salto de línea
          }
        } finally {
          lector.releaseLock();
          lector = null;
        }
      }
    } catch (err) {
      log('Error de lectura: ' + err.message);
    }
    if (puerto === p && !cerrando) alDesconectar('Se cortó la conexión con el Arduino. Revisá el cable USB.');
  }

  // ---------- conectar / desconectar ----------
  async function abrir(p) {
    await p.open({ baudRate: BAUDIOS });
    arrancarFondo();
    cerrando = false;
    puerto = p;
    escritor = p.writable.getWriter();
    estado.conectado = true;
    estado.listo = false;
    ledEnviado = {};
    decir('');
    pintar();
    mandar({ tipo: 'estado', estado });
    // Al abrir el puerto el Arduino UNO se reinicia y manda "LISTO" a los ~2 segundos.
    clearTimeout(timerArranque);
    timerArranque = setTimeout(() => {
      if (!estado.listo) { estado.listo = true; sincronizarLeds(); enviar('ESTADO'); }
    }, ESPERA_ARRANQUE_MS);
    bucleLectura(p);
    enfocar();
  }

  function mensajeError(err) {
    if (err && err.name === 'NotFoundError') return '';   // el usuario cerró el selector: no es un error
    if (err && err.name === 'InvalidStateError') return 'El puerto ya está abierto en otro lado.';
    return 'No se pudo abrir el puerto. ¿Está abierto el Monitor Serie del Arduino IDE (o otra pestaña)? Cerralo y probá de nuevo.';
  }

  async function conectarManual() {
    if (!('serial' in navigator)) { decir('Este navegador no soporta Web Serial. Usá Chrome o Edge.'); return; }
    try {
      const p = await navigator.serial.requestPort();   // abre el selector de puertos (necesita un clic)
      await abrir(p);
    } catch (err) {
      decir(mensajeError(err));
      log('Error: ' + (err && err.message));
    }
  }

  // Si ya autorizaste el puerto antes, Chrome deja abrirlo solo, sin selector.
  let abriendo = false;
  async function conectarAuto() {
    if (!('serial' in navigator) || estado.conectado || abriendo) return;
    abriendo = true;
    try {
      const puertos = await navigator.serial.getPorts();
      if (puertos.length) await abrir(puertos[0]);
    } catch (err) {
      decir(mensajeError(err));
      log('Auto-conexión falló: ' + (err && err.message));
    } finally {
      abriendo = false;
    }
  }

  function alDesconectar(texto) {
    clearTimeout(timerArranque);
    const w = escritor;
    escritor = null;
    try { w && w.releaseLock(); } catch (e) { /* nada */ }
    const p = puerto;
    puerto = null;
    estado.conectado = false;
    estado.listo = false;
    ledEnviado = {};
    pintar();
    decir(texto || '');
    mandar({ tipo: 'estado', estado });
    revisarCable();
    if (p) p.close().catch(() => {});
  }

  async function desconectarManual() {
    const p = puerto;
    if (!p) return;
    cerrando = true;
    try { if (lector) await lector.cancel(); } catch (e) { /* nada */ }   // corta el bucle de lectura
    try { await colaEscritura; } catch (e) { /* nada */ }
    alDesconectar('');                                                  // suelta el escritor y cierra el puerto
  }

  // ---------- música de fondo ----------
  // Alegre y siempre distinta: tema generado al azar en tonalidad mayor (solo acordes mayores), ~104 bpm, con una melodía de
  // marimba que camina por la pentatónica con ritmos y silencios variables, acordes suaves y bajo liviano. Cada tanto cambia
  // de tonalidad, así no hay un loop que se note. Vive acá, en el contenedor, así sigue sin cortes al cambiar de pantalla.
  // Se calla al crear las canciones (núcleo 3).
  const VOLUMEN_FONDO = 0.032;      // de fondo: se pausa (fundido rápido) mientras la persona interactúa, ver PAUSA_INTERACCION_MS
  const PASO = 60 / 104 / 2;                         // una corchea
  const TONALIDADES = [60, 62, 65, 67, 69];          // Do, Re, Fa, Sol, La (mayores)
  const PENTA = [0, 2, 4, 7, 9];                     // grados de la pentatónica mayor
  const SIGUE = { 0: [5, 7, 0, 5], 5: [0, 7, 0], 7: [0, 0, 5] };   // acorde que sigue: I, IV, V (todos mayores)
  const PAUSA_INTERACCION_MS = 4500;
  let pausaHasta = 0, timerPausa = null;
  let audioFondo = null, volFondo = null, ecoFondo = null, quiereMusica = true, timerFondo = null;
  let proximoPaso = 0, nPaso = 0, tonica = 60, raizAcorde = 0, posMelodia = 5, silencios = 0;
  const frec = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const azar = (a) => a[Math.floor(Math.random() * a.length)];

  function sonido(midi, t, dur, tipo, vol, eco) {
    const o = audioFondo.createOscillator(), g = audioFondo.createGain();
    o.type = tipo; o.frequency.value = frec(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(volFondo); if (eco) g.connect(ecoFondo);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function paso(t) {
    const p = nPaso % 8;
    if (p === 0) {                                    // nuevo compás: acorde (y de vez en cuando, nueva tonalidad)
      if (nPaso > 0 && nPaso % 64 === 0 && Math.random() < 0.7) tonica = azar(TONALIDADES);
      raizAcorde = nPaso === 0 ? 0 : azar(SIGUE[raizAcorde]);
      const r = tonica + raizAcorde;
      [0, 4, 7].forEach((s, i) => sonido(r + s, t, PASO * 7, 'triangle', 0.1 - i * 0.015, false));
      sonido(r - 12, t, PASO * 3, 'sine', 0.3, false);
      if (Math.random() < 0.6) sonido(r - 12 + 7, t + PASO * 4, PASO * 2.5, 'sine', 0.2, false);
    }
    // melodía: camina por la pentatónica (saltos chicos, a veces uno grande), con silencios para respirar
    const enTiempo = p % 2 === 0;
    if (silencios > 0) silencios--;
    else if (Math.random() < (enTiempo ? 0.62 : 0.4)) {
      const salto = azar([-1, -1, 0, 1, 1, 1, 2, -2]);
      posMelodia = Math.min(9, Math.max(1, posMelodia + salto));
      const grado = PENTA[posMelodia % 5] + 12 * Math.floor(posMelodia / 5);
      const m = tonica + 12 + grado;
      sonido(m, t, PASO * azar([1.5, 2, 3]), 'triangle', 0.2, true);
      sonido(m + 12, t, PASO * 0.9, 'sine', 0.06, true);
    } else if (Math.random() < 0.12) silencios = azar([2, 3, 4]);
    nPaso++;
  }
  function programarFondo() {
    if (!audioFondo) return;
    while (proximoPaso < audioFondo.currentTime + 1) { paso(proximoPaso); proximoPaso += PASO; }
    timerFondo = setTimeout(programarFondo, 250);
  }
  function ajustarFondo() {
    if (!audioFondo) return;
    volFondo.gain.cancelScheduledValues(audioFondo.currentTime);
    const callada = performance.now() < pausaHasta;
    volFondo.gain.setTargetAtTime(quiereMusica && !callada ? VOLUMEN_FONDO : 0, audioFondo.currentTime, callada ? 0.06 : (quiereMusica ? 1.2 : 0.25));
  }
  function arrancarFondo() {
    try {
      if (!audioFondo) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioFondo = new AC();
        volFondo = audioFondo.createGain();
        volFondo.gain.value = 0;
        volFondo.connect(audioFondo.destination);
        ecoFondo = audioFondo.createDelay(1.5);      // eco largo que difumina las campanitas
        ecoFondo.delayTime.value = PASO * 3;
        const retorno = audioFondo.createGain(); retorno.gain.value = 0.3;
        ecoFondo.connect(retorno); retorno.connect(ecoFondo); ecoFondo.connect(volFondo);
        proximoPaso = audioFondo.currentTime + 0.1;
        programarFondo();
      }
      if (audioFondo.state === 'suspended') audioFondo.resume();
      ajustarFondo();
    } catch (err) { /* sin audio */ }
  }
  // ---------- musiquita de victoria ----------
  // Suena al completar cada núcleo (progreso, progreso-2) y, más larga, en el cierre final. Va aparte de la música de fondo.
  const PANTALLAS_VICTORIA = { 'progreso': false, 'progreso-2': false, 'progreso-3': false, 'cierre-2': true };
  function victoria(final) {
    arrancarFondo();
    if (!audioFondo) return;
    const t0 = audioFondo.currentTime + 0.4;
    const nota = (midi, t, dur, vol, tipo = 'triangle') => {
      const o = audioFondo.createOscillator(), g = audioFondo.createGain();
      o.type = tipo; o.frequency.value = frec(midi);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audioFondo.destination);
      o.start(t); o.stop(t + dur + 0.05);
    };
    const corta = [[72, 0], [76, 0.11], [79, 0.22], [84, 0.33]];                                  // arpegio de Do que sube
    const larga = [[67, 0], [72, 0.11], [76, 0.22], [79, 0.33], [84, 0.44], [79, 0.58], [84, 0.7], [88, 0.84]];
    (final ? larga : corta).forEach(([m, d]) => { nota(m, t0 + d, 0.35, 0.16); nota(m - 12, t0 + d, 0.35, 0.06, 'sine'); });
    const tf = t0 + (final ? 1.05 : 0.55);                                                       // acorde final de Do mayor
    [60, 64, 67, 72, 76].forEach((m) => nota(m, tf, final ? 2.6 : 1.6, 0.11));
    nota(48, tf, final ? 2.6 : 1.6, 0.18, 'sine');
  }

  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, arrancarFondo, { once: false, passive: true }));
  // Cada pantalla nueva vuelve a tener música (salvo que ella misma la apague después).
  iframe.addEventListener('load', () => {
    let creando = false, portada = false;
    try {
      const ruta = iframe.contentWindow.location.pathname;
      creando = /crea-cancion|piano-genie|ai-duet/.test(ruta);      // sin música donde se toca un piano
      portada = /(^|\/)(index(\.html)?)?$/i.test(ruta);
    } catch (e) { /* nada */ }
    quiereMusica = !creando && !portada;      // sin música en la portada (Frecuencia Futura) ni en la creación de la canción (núcleo 3)
    arrancarFondo();
    try {
      const nombre = iframe.contentWindow.location.pathname.split('/').pop().replace(/\.html$/i, '');
      if (nombre in PANTALLAS_VICTORIA) victoria(PANTALLAS_VICTORIA[nombre]);
    } catch (e) { /* nada */ }
  });

  // ---------- reiniciar el recorrido (tecla R) ----------
  // Solo cambia la pantalla de adentro: no recarga el contenedor, así no se corta la conexión con el Arduino.
  function reiniciar() {
    try { sessionStorage.clear(); } catch (e) { /* nada */ }
    pausaHasta = 0; clearTimeout(timerPausa);
    for (const l of LEDS) ledPagina[l] = '0';
    aplicarLeds();
    pantalla().location.replace(new URL('index.html', location.href).href);
  }
  window.addEventListener('keydown', (e) => {      // por si el foco quedó en el panel del Arduino y no en la pantalla
    if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'r') reiniciar();
  });

  // ---------- mensajes de las pantallas ----------
  window.addEventListener('message', (e) => {
    if (e.source !== iframe.contentWindow) return;
    const d = e.data;
    if (!d || d.fuente !== 'pagina') return;
    if (d.tipo === 'reiniciar') reiniciar();
    else if (d.tipo === 'musica') { quiereMusica = !!d.suena; ajustarFondo(); }
    else if (d.tipo === 'interaccion') {      // la persona toca algo: la música de fondo se pausa y vuelve sola un rato después
      pausaHasta = performance.now() + PAUSA_INTERACCION_MS; ajustarFondo();
      clearTimeout(timerPausa); timerPausa = setTimeout(ajustarFondo, PAUSA_INTERACCION_MS + 50);
    }
    else if (d.tipo === 'hola') mandar({ tipo: 'estado', estado });
    else if (d.tipo === 'leds' && d.modos) {
      for (const l of LEDS) if (l in d.modos) ledPagina[l] = String(d.modos[l]);
      aplicarLeds();
    }
  });

  // Cada pantalla nueva: devolver el foco al iframe para que sigan andando las teclas.
  iframe.addEventListener('load', () => { enfocar(); revisarCable(); });

  btnConectar.addEventListener('click', conectarManual);
  btnDesconectar.addEventListener('click', desconectarManual);
  btnChip.addEventListener('click', () => { monitor.hidden = !monitor.hidden; pintar(); });

  // El panel del Arduino (botón "Conectar", monitor) queda oculto: solo se ve con consola.html?panel
  if (/[?&]panel\b/.test(location.search)) document.body.classList.add('panel');

  if ('serial' in navigator) {
    navigator.serial.addEventListener('disconnect', (e) => { if (e.target === puerto) alDesconectar('Se desconectó el Arduino.'); });
    navigator.serial.addEventListener('connect', () => { if (!estado.conectado) conectarAuto(); });
    conectarAuto();
    setInterval(() => { if (!estado.conectado && !abriendo) conectarAuto(); }, 3000);      // si el Arduino se enchufa o se reinicia después, se reconecta solo
  } else {
    decir('Este navegador no soporta Web Serial. Usá Chrome o Edge.');
  }
  pintar();
})();

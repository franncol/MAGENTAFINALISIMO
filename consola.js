/*
  CONSOLA (pantallas) — traduce lo que hace el tablero (Arduino) en acciones de ESTA pantalla.

  Se incluye en todas las pantallas. Si la pantalla se abre sola (sin consola.html) no hace nada, así que el
  mouse y el teclado siguen funcionando igual que siempre.

  Tablero: 1 perilla infinita, 1 deslizante vertical, 6 botones arcade (después 8) y 1 jack con 1 cable.
  Mensajes del Arduino:  JACK:1 / JACK:0   PERILLA:DER / PERILLA:IZQ / PERILLA:CLICK (apretada)   FADER:0-100   BOTON_ON:n / BOTON_OFF:n

  Abajo, en REGLAS, hay una línea por pantalla que dice qué la hace avanzar. "Avanzar" va siempre al destino de la
  píldora de esa pantalla, así que si cambiás un destino en el HTML, el tablero lo sigue.
*/
(() => {
  'use strict';
  // ===================== TECLA R: REINICIAR EL RECORRIDO =====================
  // Borra todo lo guardado y vuelve a la portada. Dentro de consola.html lo hace el contenedor, así el Arduino sigue conectado.
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || String(e.key).toLowerCase() !== 'r') return;
    try { sessionStorage.clear(); } catch (err) { /* nada */ }
    if (window.parent !== window) window.parent.postMessage({ fuente: 'pagina', tipo: 'reiniciar' }, '*');
    else location.replace('index.html');
  });

  if (window.parent === window) return;

  // ===================== AJUSTES =====================
  const CANT_BOTONES = 8;            // botones conectados (también NUM_BOTONES en el .ino)
  const CLICKS_PERILLA = 1;          // "toc" de la perilla (un paso) para pasar de pantalla
  const PAUSA_GIRO_MS = 380;         // tiempo mínimo entre dos pasos de perilla (evita saltear pantallas al girar rápido)
  const PAUSA_TABS_MS = 200;          // lo mismo, pero entre pestañas (ir y volver tiene que responder rápido)
  const CLICKS_TUTORIAL = 1;         // "girala un poco" en el tutorial de la perilla (o apretarla)
  const VIAJE_TUTORIAL = 120;        // "movelo un rato": recorrido total del deslizante (0-100) en el tutorial
  const VIAJE_CONTINUAR = 90;        // recorrido del deslizante para "deslizá para continuar"
  const PULSACIONES_PADS = 4;        // tutorial de los botones: cuántas pulsaciones (cualquiera) hacen falta
  const PAUSA_PADS_MS = 350;         // ...y cuánto espera después de la última
  const ESPERA_ZONA_MS = 220;        // en las tabs: el deslizante tiene que quedarse quieto este tiempo para cambiar de tab
  const FADER_MIN = 2, FADER_MAX = 100;   // el deslizante real entrega de 2 a 100: se reescala a 0-100 para repartir las tabs en partes iguales
  const HISTERESIS = 2;              // en las tabs / gráfico: margen (en puntos) para que no "tiemble" en el borde de una zona
  const BANDA_MUERTA = 5;           // el deslizante solo cuenta recorrido si se movió al menos esto (ignora temblor/ruido)
  const HISTERESIS_TABS = 3;         // margen en el borde entre tabs (evita el parpadeo al frenar justo en el límite)
  const DESPLAZAMIENTO_MIN = 25;    // en "movelo un rato": además del recorrido, el deslizante tiene que alejarse al menos esto de donde estaba (un golpe o temblor no alcanza)
  const CONFIRMA_ZONA_MS = 45;       // en tabs / gráfico: la nueva zona tiene que mantenerse este tiempo para cambiar (filtra golpes y temblor)
  const MOVIMIENTO_MIN = 10;         // cuánto hay que mover el deslizante, desde que se abre la pantalla, para que empiece a mandar
  const GRACIA_MS = 500;             // al abrir una pantalla se ignoran los eventos un instante (evita saltos dobles)
  const BOTONES_PIANO = CANT_BOTONES;

  // ===================== COLORES DE LOS BOTONES =====================
  // El número del botón es el orden de los pines (D6 = 1 ... D13 = 8). Las pantallas del último núcleo muestran cada
  // opción con un color: el botón que se aprieta es el de ese color.
  //   1 rosa (D6) · 2 cian (D7) · 3 amarillo (D8) · 4 naranja (D9) · 5 violeta (D10) · 6 azul (D11) · 7 verde (D12) · 8 blanco (D13)
  const BOTON_DE_COLOR = { rosa: 1, magenta: 1, cian: 2, celeste: 2, amarillo: 3, amarilla: 3, naranja: 4, violeta: 5, azul: 6, verde: 7, blanco: 8, blanca: 8 };
  const botonDeColor = (txt) => { const m = /(rosa|magenta|cian|celeste|amarill[oa]|naranja|violeta|azul|verde|blanc[oa])/i.exec(txt || ''); return m ? BOTON_DE_COLOR[m[1].toLowerCase()] : null; };

  // ===================== REGLAS POR PANTALLA =====================
  //  tipo:  inicio | cable | cableFuera | perillaPoco | deslizantePoco | botones4 | perilla | grafico | tabs | pads | piano | practica1 | quiz | nada
  //  leds:  qué LEDs invitan a actuar (T = titila, 1 = fijo)
  const REGLAS = {
    'index':                { tipo: 'inicio', leds: { PIANO: '1', PERILLA: '1', SLIDER: '1', JACK: '1' } },      // portada: todos los LEDs prendidos
    'bienvenido':           { tipo: 'nada' },                                           // pasa sola (ver bienvenido.html)
    'equipo-jacks':         { tipo: 'cable', leds: { JACK: 'T' } },
    'equipo-perilla':       { tipo: 'perillaPoco', atras: 'equipo-jacks.html', leds: { PERILLA: 'T' } },
    'equipo-slider':        { tipo: 'deslizantePoco', atras: 'equipo-perilla.html', viaje: VIAJE_TUTORIAL, leds: { SLIDER: 'T' } },
    'equipo-botones':       { tipo: 'botones4', atras: 'equipo-slider.html', leds: { PIANO: 'T' } },

    // Núcleo 1: la perilla recorre las pantallas (derecha = seguir, izquierda = volver)
    'como-funciona':        { tipo: 'perilla', atras: 'equipo-botones.html', leds: { PERILLA: 'T' } },
    'n1-magenta':           { tipo: 'slides', sig: 'modelo.html', atras: 'como-funciona.html', leds: { PERILLA: 'T' } },     // 3 tarjetas que pasan con la perilla (ver n1-magenta.html)
    'modelo':               { tipo: 'perilla', atras: 'n1-magenta.html', leds: { PERILLA: 'T' } },
    'canales':              { tipo: 'tabs' },       // una sola pantalla con 3 paneles (canales.html)
    'motor':                { tipo: 'perilla', atras: 'canales.html#ultima', leds: { PERILLA: 'T' } },
    'grafico':              { tipo: 'grafico', atras: 'motor.html', leds: { SLIDER: 'T', PERILLA: 'T' } },
    'progreso':             { tipo: 'cable', atras: 'grafico.html', leds: { JACK: 'T' } },      // cambio de cable: solo el LED del jack

    // Núcleo 2: el deslizante cambia de tab; la perilla pasa de grupo de tabs cuando se vieron todas
    'como-interactua':      { tipo: 'perilla', atras: 'progreso.html', leds: { PERILLA: 'T' } },     // "Girá la perilla y explorá esta sección"
    'interactua':           { tipo: 'tabs' },       // una sola pantalla con 3 paneles (interactua.html)
    'apps':                 { tipo: 'tabs' },       // una sola pantalla con 4 paneles (apps.html)
    // Orden: ¡Descubrí la IA en acción! → Piano Genie → ¡Tu música empieza acá! → AI Duet → cable
    'ahora-te-toca':        { tipo: 'perilla', atras: 'apps.html#ultima', leds: { PERILLA: 'T' } },
    'genie-info':           { tipo: 'perilla', atras: 'ahora-te-toca.html', leds: { PERILLA: 'T' } },
    'piano-genie':          { tipo: 'piano', sig: 'ai-duet.html', atras: 'genie-info.html', leds: { PIANO: 'T', PERILLA: 'T' } },                    // solo avanza girando la perilla
    'ai-duet':              { tipo: 'perilla', atras: 'piano-genie.html', leds: { PERILLA: 'T' } },
    'progreso-2':           { tipo: 'cable', atras: 'ai-duet.html', leds: { JACK: 'T' } },

    // Núcleo 3
    // Núcleo 3: todo con los pads
    'ponete-a-prueba':      { tipo: 'pads', atras: 'progreso-2.html', leds: { PERILLA: 'T' } },
    'magenta-practica-1':   { tipo: 'practica1', atras: 'ponete-a-prueba.html', leds: { PIANO: 'T' } },
    'magenta-practica-2':   { tipo: 'practica1', atras: 'magenta-practica-1.html', leds: { PIANO: 'T' } },
    'quiz-aviso':           { tipo: 'cualquierBoton', sig: 'quiz-intro.html', atras: 'magenta-practica-2.html', leds: { PIANO: 'T' } },      // cualquier botón avanza
    'quiz-intro':           { tipo: 'cualquierBoton', sig: 'quiz.html', atras: 'quiz-aviso.html', leds: { PIANO: 'T' } },   // aquí avanza cualquier botón (no la perilla)
    'quiz':                 { tipo: 'quiz', atras: 'quiz-intro.html', leds: { PIANO: 'T' } },   // pads 1-4 eligen; después cualquier pad sigue
    'cierre-1':             { tipo: 'pads', atras: 'quiz-intro.html', leds: { PIANO: 'T' } },   // cualquier botón sigue
    'crea-tu-musica':       { tipo: 'perilla', atras: 'cierre-1.html', leds: { PERILLA: 'T' } },                                           // pasa sola (ver cierre-1.html)
    'elegi-cancion':        { tipo: 'cancion', atras: 'crea-tu-musica.html', leds: { PIANO: 'T', PERILLA: 'T' } },   // carrusel: la perilla recorre y elige; cada botón elige la canción de su color
    'crea-cancion':         { tipo: 'creacion', atras: 'elegi-cancion.html', leds: { PIANO: 'T' } },   // pads 1-4 (ver cancion.js)
    'progreso-3':           { tipo: 'perilla', sig: 'cierre-2.html', atras: 'crea-cancion.html', leds: { PERILLA: 'T' } },      // girar o apretar la perilla sigue al cierre
    'cierre-2':             { tipo: 'cableFuera', leds: { JACK: 'T' } },
  };

  // Grupos de tabs del núcleo 2: hay que ver todas las tabs del grupo para poder pasar al siguiente.
  const GRUPOS = [
    { archivo: 'canales', paginas: ['canales-midi', 'canales-audio', 'canales-texto'], siguiente: 'motor.html', atras: 'modelo.html' },
    { archivo: 'interactua', paginas: ['interactua-tocar', 'interactua-transformar', 'interactua-generar'], siguiente: 'apps.html', atras: 'como-interactua.html' },
    { archivo: 'apps', paginas: ['apps-continue', 'apps-generate', 'apps-interpolacion'], siguiente: 'ahora-te-toca.html', atras: 'interactua.html#ultima' },
  ];
  // ===================== BASE =====================
  const archivo = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/i, '') || 'index';
  let pagina = archivo;      // en las pantallas con slider pasa a ser el id de la pestaña visible
  const regla = Object.assign({}, REGLAS[archivo]);
  const nacio = performance.now();
  const enGracia = () => performance.now() - nacio < GRACIA_MS;

  const enviar = (msg) => window.parent.postMessage(Object.assign({ fuente: 'pagina' }, msg), '*');
  const ir = (url) => {
    if (!url || navegando) return;
    url = segunSlider(url);
    if (pagina === 'modelo' && /n1-magenta/.test(url)) { try { sessionStorage.setItem('n1-slide', 'ultima'); } catch (e) { /* nada */ } }   // al volver, MAgenTA abre en su última tarjeta
    navegando = true;
    if (window.irA) window.irA(url); else location.href = new URL(url, location.href).href;
  };
  let navegando = false;
  // Al entrar a un grupo de tabs, abrir directamente la tab que le toca a la posición actual del deslizante.
  function segunSlider(url) {
    const g = GRUPOS.find((x) => url.split('#')[0].split('/').pop().replace(/\.html.*$/, '') === x.archivo);
    if (!g) return url;
    let v = hw.fader;
    if (v == null) { try { v = parseFloat(sessionStorage.getItem('magenta-fader')); } catch (e) { v = NaN; } }
    if (v == null || Number.isNaN(v)) return url;
    return url.split('#')[0] + '#' + g.paginas[zonaDeslizante(v, g.paginas.length, null)];
  }
  // LEDs: el de la perilla solo se prende cuando se puede usar, o sea cuando el gif de la perilla está a la vista
  // (en las pantallas que no tienen gif manda la regla de la pantalla). Se revisa seguido porque el gif aparece con retraso.
  let ledsBase = {}, ledsEnviados = '';
  const perillaALaVista = () => {
    const g = document.querySelector('.h2-perilla, .qh-gif');
    if (!g) return null;
    const cs = getComputedStyle(g);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.5;
  };
  function emitirLeds() {
    const m = Object.assign({ JACK: '0', PERILLA: '0', SLIDER: '0', PIANO: '0' }, ledsBase);
    const v = perillaALaVista();
    if (v === true) m.PERILLA = 'T'; else if (v === false) m.PERILLA = '0';
    const clave = JSON.stringify(m);
    if (clave === ledsEnviados) return;
    ledsEnviados = clave;
    enviar({ tipo: 'leds', modos: m });
  }
  const leds = (modos) => { ledsBase = modos || {}; ledsEnviados = ''; emitirLeds(); };
  let ticLeds = 0;
  setInterval(() => { if (++ticLeds % 12 === 0) ledsEnviados = ''; emitirLeds(); }, 250);      // cada ~3 s se reenvían igual (por si el contenedor perdió el estado)
  // Pantallas con slides / tabs: hasta haber explorado todas no se puede pasar con la perilla (el gif aparece recién entonces).
  const bloqueada = () => !!document.querySelector('.h2-perilla.esperar') && !document.documentElement.classList.contains('perilla-lista');

  // Destino de la píldora ("avanzar") de esta pantalla.
  const destino = () => {
    if (regla.sig) return regla.sig;
    const a = document.querySelector('a.pildora-tut, a.pildora-paso, a.n1-boton, a.c2-pildora');
    return (a && a.getAttribute('href')) || document.body.dataset.sig || null;
  };

  // Teclas y toques simulados: las pantallas ya entienden el teclado y los toques.
  const tecla = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: String(k), bubbles: true }));
  const tocar = (el) => { if (el) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); };

  // ---------- sonidos de respuesta (suaves, tipo interfaz) ----------
  // Dar vuelta una card, elegir una opción, acertar / fallar: un toque corto que confirma la acción. Volumen bajo y parejo.
  let efCtx = null;
  const ef = () => { try { efCtx = efCtx || new (window.AudioContext || window.webkitAudioContext)(); if (efCtx.state === 'suspended') efCtx.resume(); return efCtx; } catch (e) { return null; } };
  function nota(c, t, f, dur, vol, tipo, f2) {
    const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = tipo || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.8);
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  window.Efectos = {
    elegir() { const c = ef(); if (!c) return; const t = c.currentTime + 0.005; nota(c, t, 660, 0.16, 0.07); nota(c, t, 990, 0.12, 0.025); },
    pestana() { const c = ef(); if (!c) return; const t = c.currentTime + 0.005; nota(c, t, 587, 0.12, 0.07, 'triangle'); nota(c, t + 0.06, 880, 0.14, 0.05); },
    giro() {      // soplido filtrado que sube + dos notitas: la card se da vuelta
      const c = ef(); if (!c) return; const t = c.currentTime + 0.005;
      const n = Math.floor(c.sampleRate * 0.28), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
      const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.26);
      g.gain.value = 0.05; s.connect(bp); bp.connect(g); g.connect(c.destination); s.start(t);
      nota(c, t + 0.1, 523, 0.2, 0.06); nota(c, t + 0.19, 784, 0.28, 0.06);
    },
    acierto() { const c = ef(); if (!c) return; const t = c.currentTime + 0.005; [523, 659, 784].forEach((f, i) => nota(c, t + i * 0.09, f, 0.3, 0.07)); },
    error() { const c = ef(); if (!c) return; const t = c.currentTime + 0.005; nota(c, t, 330, 0.28, 0.06, 'triangle'); nota(c, t + 0.12, 262, 0.4, 0.06, 'triangle'); },
  };
  // La perilla (gif) sube un poco para quedar a la altura de los puntos de progreso.
  { const e = document.createElement('style'); e.textContent = '.h2-perilla{margin-top:-14px !important}.h2-perilla,.qh-gif{pointer-events:auto !important;cursor:pointer}'; document.head.appendChild(e); }
  // Cards de "Elegí tu canción" (clic o botón de la consola, que dispara el clic) y pestañas.
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.ec-card')) window.Efectos.elegir(); }, true);

  // Los navegadores no dejan sonar audio sin un gesto del usuario; el clic en "Conectar Arduino" cuenta,
  // pero nos aseguramos de que cualquier contexto de audio de la página quede activo.
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) window.AudioContext = class extends AC { constructor(...a) { super(...a); this.resume().catch(() => {}); } };

  // ===================== ESTADO DEL TABLERO (lo que se vio desde que se abrió la pantalla) =====================
  const hw = { jack: null, fader: null };
  let cableAfuera = true;        // ¿se vio el cable desenchufado? (para "desconectalo y volvelo a conectar")
  let anclaFader = null;         // valor del deslizante al abrir la pantalla
  let viaje = 0;                 // recorrido total del deslizante desde que se abrió la pantalla
  let ultimoFader = null;
  let desplazamientoMax = 0;      // cuánto llegó a alejarse el deslizante de donde estaba al abrir la pantalla
  let giros = 0, dirGiros = 0, tGiros = 0, girosTotales = 0;
  let pulsaciones = 0, timerPads = null;

  // Clicks seguidos de la perilla en la misma dirección (se reinicia si cambia de sentido o se frena).
  function girar(dir) {
    const ahora = performance.now();
    if (dir !== dirGiros || ahora - tGiros > 1200) giros = 0;
    dirGiros = dir; tGiros = ahora;
    giros += 1; girosTotales += 1;
    return giros;
  }

  // ===================== INDICADOR DE PROGRESO DEL RECORRIDO =====================
  // Puntitos abajo, centrados: uno por pantalla del recorrido de cada núcleo (empiezan después de la intro; el tutorial no lleva). Los ya recorridos quedan llenos, el actual brilla.
  // El quiz no lleva (ya tiene su propia barra de progreso) y las pantallas de portada / cierre final tampoco.
  const RECORRIDOS = [
    ['modelo', 'canales', 'motor', 'grafico', 'progreso'],            // núcleo 1: desde "Así se alimenta el modelo" (MAgenTA lleva sus propios puntos de tarjeta)
    ['interactua', 'apps', 'ahora-te-toca', 'genie-info', 'piano-genie', 'ai-duet', 'progreso-2'],            // núcleo 2: desde la pantalla que sigue a "¿Cómo interactúa?"
    ['magenta-practica-1', 'magenta-practica-2', 'quiz-aviso', 'quiz-intro', 'cierre-1', 'crea-tu-musica'],            // núcleo 3: desde la que sigue a "Ponete a prueba" hasta antes de elegir canción (de ahí en más es la etapa final, sin puntos)
  ];
  (() => {
    const recorrido = RECORRIDOS.find((r) => r.includes(archivo));
    const stage = document.querySelector('.stage');
    if (!recorrido || !stage) return;
    const estilo = document.createElement('style');
    estilo.textContent = '.rec-puntos{position:absolute;left:60px;top:1002px;display:flex;gap:18px;pointer-events:none;z-index:5}'
      + '.rec-puntos i{width:16px;height:16px;border-radius:50%;background:#7e57c2;opacity:.35}'
      + '.rec-puntos i.hecho{background:#6f51ad;opacity:.85}'
      + '.rec-puntos i.ahora{background:#a98bff;opacity:1;box-shadow:0 0 10px #a98bff}';
    document.head.appendChild(estilo);
    const aqui = recorrido.indexOf(archivo);
    const caja = document.createElement('div');
    caja.className = 'rec-puntos';
    caja.setAttribute('aria-hidden', 'true');
    caja.innerHTML = recorrido.map((_, k) => `<i class="${k < aqui ? 'hecho' : k === aqui ? 'ahora' : ''}"></i>`).join('');
    stage.appendChild(caja);
  })();

  // ===================== TABS DEL NÚCLEO 2 =====================
  const CLAVE_VISTAS = 'magenta-visitadas';
  const leerVistas = () => { try { return JSON.parse(sessionStorage.getItem(CLAVE_VISTAS)) || []; } catch (e) { return []; } };
  const grupo = GRUPOS.find((g) => g.archivo === archivo);
  let tabInicial = 0;
  if (grupo) {
    const h = decodeURIComponent((location.hash || '').slice(1));
    if (h === 'ultima') tabInicial = grupo.paginas.length - 1;
    else if (grupo.paginas.includes(h)) tabInicial = grupo.paginas.indexOf(h);
    // La pestaña que se ve la define SIEMPRE la posición del deslizante (arriba de todo = la primera, abajo de todo = la última).
    try { const g = parseFloat(sessionStorage.getItem('magenta-fader')); if (!Number.isNaN(g)) tabInicial = zonaDeslizante(g, grupo.paginas.length, null); } catch (e) { /* nada */ }
    pagina = grupo.paginas[tabInicial];
  }
  // La pestaña de arranque NO se cuenta como vista hasta confirmar dónde está el slider (ver confirmarInicial).
  const gruposCompleto = () => grupo && grupo.paginas.every((p) => leerPasadas().includes(p));      // se pasó por todas las pestañas en esta visita
  // Pantallas con slider (pestañas de núcleo 1 y 2): el gif de la perilla no aparece hasta haber pasado por TODAS las
  // pestañas en esta visita (no depende del tiempo). Cada vez que se entra al grupo se empieza de cero.
  const CLAVE_PASADAS = 'magenta-pasadas';
  const leerPasadas = () => { try { return JSON.parse(sessionStorage.getItem(CLAVE_PASADAS)) || []; } catch (e) { return []; } };
  const guardarPasadas = (lista) => { try { sessionStorage.setItem(CLAVE_PASADAS, JSON.stringify(lista)); } catch (e) { /* nada */ } };
  const marcarPasada = (p) => { if (grupo && grupo.paginas.includes(p)) guardarPasadas([...new Set([...leerPasadas().filter((x) => grupo.paginas.includes(x)), p])]); };
  if (!grupo) guardarPasadas([]);
  let inicialConfirmado = false;
  function confirmarInicial() {
    if (inicialConfirmado || !grupo) return;
    inicialConfirmado = true;
    const v = new Set(leerVistas()); v.add(pagina);
    try { sessionStorage.setItem(CLAVE_VISTAS, JSON.stringify([...v])); } catch (e) { /* nada */ }
    marcarPasada(pagina); revisarPerilla();
  }
  if (grupo) setTimeout(confirmarInicial, 1500);      // sin Arduino: la pestaña que se ve es la que cuenta
  // Sin transiciones mientras se acomoda la pestaña de arranque (si no, se ve primero la de arriba y después se mueve).
  { const e = document.createElement('style'); e.textContent = '.tabs-inicio .h2-tab,.tabs-inicio .n1h-tab,.tabs-inicio .n1h-tab *,.tabs-inicio .h2-pulgar,.tabs-inicio .h2-card,.tabs-inicio .h2-card *{transition:none !important}'; document.head.appendChild(e); }
  const revisarPerilla = () => { if (grupo && grupo.paginas.every((p) => leerPasadas().includes(p))) document.documentElement.classList.add('perilla-lista'); };
  revisarPerilla();
  if (pagina === 'index') { try { sessionStorage.clear(); } catch (e) { /* nada */ } }      // en la portada el recorrido arranca de cero

  // Zona del deslizante (0 = arriba = primera tab). Con histéresis respecto de la tab actual.
  const normFader = (v) => Math.min(100, Math.max(0, ((v - FADER_MIN) / (FADER_MAX - FADER_MIN)) * 100));
  function zonaDeslizante(v, n, actual, hist = HISTERESIS) {
    v = normFader(v);
    const ancho = 100 / n;
    const crudo = Math.min(n - 1, Math.max(0, Math.floor((100 - v) / ancho)));
    if (actual == null || actual < 0) return crudo;
    const arriba = 100 - actual * ancho, abajo = 100 - (actual + 1) * ancho;
    if (v <= arriba + hist && v >= abajo - hist) return actual;
    return crudo;
  }

  function ledsTabs() { leds({ PERILLA: 'T', SLIDER: 'T' }); }

  // Sincroniza `a` (lo que se ve) con `b` (el estado de la otra pestaña): solo cambia clases, estilos, imágenes y textos
  // (nunca reemplaza elementos), así las transiciones CSS mueven suave la pestaña elegida y el pulgar del slider.
  function sincronizar(a, b) {
    if (a.nodeType !== b.nodeType) return false;
    if (a.nodeType === 3) { if (a.textContent !== b.textContent) a.textContent = b.textContent; return true; }
    if (a.nodeType !== 1 || a.tagName !== b.tagName) return false;
    const ha = [...a.childNodes].filter((n) => n.nodeType !== 8), hb = [...b.childNodes].filter((n) => n.nodeType !== 8);
    if (ha.length !== hb.length) { ha.forEach((h) => h.remove()); hb.forEach((h) => a.appendChild(document.importNode(h, true))); return true; }
    for (const at of ['class', 'style', 'src']) {
      const v = b.getAttribute(at);
      if (v == null) a.removeAttribute(at); else if (a.getAttribute(at) !== v) a.setAttribute(at, v);
    }
    ha.forEach((h, k) => { if (!sincronizar(h, hb[k])) a.replaceChild(document.importNode(hb[k], true), h); });
    return true;
  }

  // ---- UN SOLO HTML por grupo de pestañas ----
  // canales.html / interactua.html / apps.html tienen todas las pestañas como paneles apilados en la misma pantalla.
  // Cambiar de pestaña no carga ni reemplaza nada: la pestaña y el pulgar solo cambian de clase/posición y los paneles
  // se cruzan con un deslizamiento corto.
  const FIJO = '.n2-nav, .n2-titulo, .a-titulo, .n2-bajada, .pestanas, .halo, h1, .h2-slider, .h2-perilla';
  const EASE_TAB = 'cubic-bezier(.16, 1, .3, 1)';
  const paneles = {};
  if (grupo) document.querySelectorAll('.tab-panel').forEach((el) => { el.dataset.tab.split(' ').forEach((id) => { paneles[id] = el; }); });      // un panel puede servir a varias pestañas (¿Cómo interactúa?: solo cambian los fondos de las cards)
  let panelActivo = null, tokenPanel = 0;

  function fijosDe(id) {
    const tpl = document.getElementById('fijos-' + id);
    return tpl ? [...tpl.content.children] : [];
  }
  function sincronizarFijos(id) {
    const main = document.querySelector('main.diseno');
    const actuales = [...main.children].filter((e) => e.matches(FIJO)), nuevos = fijosDe(id);
    actuales.forEach((e, k) => { if (nuevos[k]) sincronizar(e, nuevos[k]); });
    apagarVistas();
  }
  // Núcleo 2: las pestañas ya pasadas/visitadas (menos la actual) se ven apagadas.
  function apagarVistas() {
    if (!grupo) return;
    const pasadas = leerPasadas();
    document.querySelectorAll('.h2-tab').forEach((t, k) => t.classList.toggle('vista', grupo.paginas[k] !== pagina && pasadas.includes(grupo.paginas[k])));
  }
  // ¿Cómo interactúa?: las cards no cambian; solo se enciende o apaga el fondo según la opción elegida (1, 1-2 o 1-2-3).
  // Cada gráfico (piano, transformar, generar) empieza a animarse al elegir su pestaña y sigue andando en las siguientes.
  let tabMax = -1;
  function pintarCards(i) {
    if (archivo !== 'interactua') return;
    document.querySelectorAll('.h2-card').forEach((c, k) => c.classList.toggle('on', k <= i));
    tabMax = Math.max(tabMax, i);
    const graficos = [['.h2-piano'], ['.h2-tf'], ['.h2-notas']];
    graficos.forEach((sel, k) => { if (k <= tabMax) document.querySelectorAll(sel[0]).forEach((g) => g.classList.add('corre')); });
  }
  function mostrarInicial() {
    if (!grupo) return;
    document.documentElement.classList.add('tabs-inicio');
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('tabs-inicio')));
    Object.values(paneles).forEach((el) => { el.style.visibility = 'hidden'; });
    if (paneles[pagina]) paneles[pagina].style.visibility = 'visible';
    panelActivo = pagina;
    pintarCards(grupo.paginas.indexOf(pagina));
    if (grupo.paginas.indexOf(pagina) > 0) sincronizarFijos(pagina);      // sin animar: es la pestaña con la que se abre la pantalla
    apagarVistas();
    if (pagina === 'canales-texto' && window.escribirPrompt) setTimeout(() => window.escribirPrompt(), 900);
    if (window.alCambiarPestana) window.alCambiarPestana(pagina);
  }
  mostrarInicial();
  // Clic / toque en una pestaña: cambia dentro de la misma pantalla (nunca navega).
  if (grupo) document.addEventListener('click', (e) => {
    const a = e.target.closest('.h2-tab, .n1h-tab');
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    const i = [...a.parentElement.children].filter((x) => x.matches('.h2-tab, .n1h-tab')).indexOf(a);
    if (i >= 0) cambiarTab(i);
  }, true);

  // Cambio de pestaña sin animación: para cuando se confirma dónde está el slider al abrir la pantalla.
  function cambiarInstantaneo(z) {
    const h = document.documentElement;
    h.classList.add('tabs-inicio');
    cambiarTab(z);
    Object.values(paneles).forEach((el) => el.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* nada */ } }));
    setTimeout(() => h.classList.remove('tabs-inicio'), 150);
  }
  function cambiarTab(i) {
    const p = grupo.paginas[i];
    if (!paneles[p] || p === panelActivo) return;
    const dir = i >= grupo.paginas.indexOf(panelActivo) ? 1 : -1;
    const saliente = paneles[panelActivo], entrante = paneles[p];
    pagina = p; panelActivo = p;
    tSwap = performance.now();
    if (window.alCambiarPestana) window.alCambiarPestana(p);      // pantallas con sonido por pestaña (canales-sonido.js)
    if (window.Efectos) window.Efectos.pestana();      // sonidito al cambiar de pestaña, en el momento (con slider, perilla o toque)

    if (p !== 'canales-texto' && window.cancelarPrompt) window.cancelarPrompt();      // si se estaba escribiendo el texto, se corta
    sincronizarFijos(p);          // pestañas, pulgar, título: cambian en el lugar (transiciones CSS)
    pintarCards(i);
    if (saliente === entrante) {      // mismo panel: no se cruza nada, solo cambian los fondos
      const v1 = new Set(leerVistas()); v1.add(p);
      try { sessionStorage.setItem(CLAVE_VISTAS, JSON.stringify([...v1])); } catch (e) { /* nada */ }
      marcarPasada(p); revisarPerilla(); ledsTabs();
      return;
    }

    // los paneles se cruzan: el que sale se desliza y se desvanece mientras el nuevo entra (nunca queda la pantalla vacía)
    const token = ++tokenPanel;
    Object.values(paneles).forEach((el) => { el.getAnimations().forEach((a) => a.cancel()); if (el !== saliente && el !== entrante) el.style.visibility = 'hidden'; });
    saliente.style.visibility = 'visible';
    saliente.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-40 * dir}px 0` }], { duration: 260, easing: 'ease-in', fill: 'forwards' })
      .onfinish = () => { if (token === tokenPanel) { saliente.style.visibility = 'hidden'; saliente.getAnimations().forEach((a) => a.cancel()); } };
    entrante.style.visibility = 'visible';
    entrante.animate([{ opacity: 0, translate: `${40 * dir}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 480, easing: EASE_TAB });
    if (p === 'canales-texto' && window.escribirPrompt) window.escribirPrompt();      // el texto del canal TEXTO se escribe al aparecer

    const v = new Set(leerVistas()); v.add(p);
    try { sessionStorage.setItem(CLAVE_VISTAS, JSON.stringify([...v])); } catch (e) { /* nada */ }
    marcarPasada(p);
    revisarPerilla();
    ledsTabs();
    moverPulgar(hw.fader);
  }
  // El pulgar dibujado del slider NO sigue el valor exacto del deslizante real: queda alineado con la pestaña elegida y se
  // acomoda por tercios / cuartos (su posición sale de la plantilla de cada pestaña, ver sincronizarFijos), como en el gráfico.
  function moverPulgar() { /* la posición la fija la pestaña activa */ }  let tSwap = 0, timerZona = null;
  function conTabs(v) {
    if (!grupo || v == null || navegando) return;
    const actual = grupo.paginas.indexOf(pagina);
    const z = zonaDeslizante(v, grupo.paginas.length, actual, HISTERESIS_TABS);
    if (z === actual) { clearTimeout(timerZona); timerZona = null; return; }
    if (timerZona) return;                  // ya se está confirmando el cambio
    timerZona = setTimeout(() => {          // la nueva zona tiene que mantenerse un instante: un golpe o temblor no cambia de tab
      timerZona = null;
      const a2 = grupo.paginas.indexOf(pagina);
      const z2 = zonaDeslizante(hw.fader, grupo.paginas.length, a2, HISTERESIS_TABS);
      if (z2 !== a2 && !navegando) cambiarTab(z2);
    }, CONFIRMA_ZONA_MS);
  }

  if (grupo) {      // recordar dónde estaba el deslizante al llegar (viene de la pantalla anterior)
    try { const g = parseFloat(sessionStorage.getItem('magenta-fader')); if (!Number.isNaN(g)) { hw.fader = g; anclaFader = g; ultimoFader = g; } } catch (e) { /* nada */ }
    moverPulgar(hw.fader);
  }

  // ===================== GRÁFICO: el deslizante elige una de las 4 pistas =====================
  let filaGrafico = -1, graficoActivo = false, timerGrafico = null;
  if (archivo === 'grafico') {      // la pista que ya se ve es la del deslizante donde quedó
    try {
      const g = parseFloat(sessionStorage.getItem('magenta-fader'));
      if (!Number.isNaN(g)) { hw.fader = g; anclaFader = g; ultimoFader = g; filaGrafico = zonaDeslizante(g, document.querySelectorAll('.gr-fila').length || 4, null); }
    } catch (e) { /* nada */ }
  }
  function conGrafico(v) {
    const filas = [...document.querySelectorAll('.gr-fila')];
    if (!filas.length) return;
    if (!graficoActivo && Math.abs(v - anclaFader) < MOVIMIENTO_MIN) return;
    graficoActivo = true;
    const z = zonaDeslizante(v, filas.length, filaGrafico, HISTERESIS_TABS);
    if (z === filaGrafico) { clearTimeout(timerGrafico); timerGrafico = null; return; }
    if (timerGrafico) return;
    timerGrafico = setTimeout(() => {
      timerGrafico = null;
      const z2 = zonaDeslizante(hw.fader, filas.length, filaGrafico, HISTERESIS_TABS);
      if (z2 !== filaGrafico) { filaGrafico = z2; filas[z2].click(); }
    }, CONFIRMA_ZONA_MS);
  }

  // ===================== QUIZ =====================
  const quizRespondida = () => { const d = document.getElementById('dato-etq'); return !!d && !d.hidden; };
  const ledsQuiz = () => leds({ PIANO: 'T' });

  // ===================== EVENTOS =====================
  const CLAVE_FADER = 'magenta-fader';
  function conFader(v) {
    hw.fader = v;
    try { sessionStorage.setItem(CLAVE_FADER, String(v)); } catch (e) { /* nada */ }
    if (anclaFader == null) anclaFader = v;
    if (ultimoFader == null) ultimoFader = v;
    if (Math.abs(v - ultimoFader) >= BANDA_MUERTA) { viaje += Math.abs(v - ultimoFader); ultimoFader = v; }
    desplazamientoMax = Math.max(desplazamientoMax, Math.abs(v - anclaFader));
    if (regla.tipo === 'tabs') { conTabs(v); moverPulgar(v); return; }      // las tabs responden al instante, sin esperar
    if (enGracia() || navegando) return;
    switch (regla.tipo) {
      case 'inicio': if (desplazamientoMax >= DESPLAZAMIENTO_MIN) ir('bienvenido.html'); break;      // portada: cualquier movimiento del deslizante
      case 'deslizantePoco': if (viaje >= regla.viaje && desplazamientoMax >= DESPLAZAMIENTO_MIN) ir(destino()); break;
      case 'grafico': conGrafico(v); break;
      default:
    }
  }

  function conJack(valor) {
    const cambio = hw.jack != null && hw.jack !== valor;
    hw.jack = valor;
    if (valor === 0) cableAfuera = true;
    if (enGracia() || navegando) return;
    if (regla.tipo === 'inicio' && cambio) { ir('bienvenido.html'); return; }      // portada: enchufar o sacar el cable también avanza
    if (regla.tipo === 'cable' && valor === 1 && cableAfuera) ir(destino());
    if (regla.tipo === 'cableFuera' && valor === 0) ir('index.html');
  }

  let tPaso = 0, dirPaso = 0;
  function conPerilla(dir) {      // dir: +1 derecha, -1 izquierda, 0 = apretaron
    if (dir !== 0) {              // un paso por vez: ignora los que llegan pegados o en sentido contrario (temblor)
      const ahora = performance.now();
      const entreTabs = regla.tipo === 'tabs' && grupo && grupo.perilla;      // entre pestañas se puede ir y volver enseguida
      if (ahora - tPaso < (entreTabs ? PAUSA_TABS_MS : PAUSA_GIRO_MS)) return;
      if (!entreTabs && dir !== dirPaso && ahora - tPaso < PAUSA_GIRO_MS * 2 && dirPaso !== 0) { tPaso = ahora; dirPaso = dir; return; }
      tPaso = ahora; dirPaso = dir;
    }
    if (regla.tipo === 'inicio') { ir('bienvenido.html'); return; }      // portada: cualquier giro o click de la perilla avanza
    const n = dir === 0 ? CLICKS_PERILLA : girar(dir);
    if (regla.tipo === 'creacion') { if (window.creacionPerilla) window.creacionPerilla(dir); return; }
    if (dir >= 0 && regla.tipo !== 'tabs' && bloqueada()) return;
    // En toda pantalla, girar la perilla a la izquierda vuelve a la anterior (si la pantalla ya lo resuelve distinto, lo hace el switch).
    if (dir < 0 && regla.atras && ['perillaPoco', 'deslizantePoco', 'botones4', 'pads', 'practica1', 'cualquierBoton'].includes(regla.tipo)) { ir(regla.atras); return; }
    if (dir >= 0 && ['pads', 'practica1'].includes(regla.tipo)) { ir(destino()); return; }      // girar a la derecha o apretar
    switch (regla.tipo) {
      case 'quiz':      // ya respondida: la perilla sigue a la próxima pregunta; a la izquierda, vuelve a la intro
        if (dir >= 0 && quizRespondida()) { const c = document.getElementById('cta'); if (c) c.click(); }
        break;      // en las preguntas no se puede volver atrás
      case 'slides':
        if (dir >= 0 && n >= CLICKS_PERILLA) { if (!(window.Slides && window.Slides.next())) ir(destino()); }
        else if (dir < 0) { if (!(window.Slides && window.Slides.prev()) && regla.atras) ir(regla.atras); }
        break;
      case 'perillaPoco': if (dir === 0 || girosTotales >= CLICKS_TUTORIAL) ir(destino()); break;
      case 'perilla':
      case 'grafico':
        if (dir >= 0 && n >= CLICKS_PERILLA) ir(destino());
        else if (dir < 0 && regla.atras) ir(regla.atras);          // volver atrás: 1 click a la izquierda
        break;
      case 'cable':
      case 'piano':
        if (dir < 0 && regla.atras) ir(regla.atras);
        else if (dir >= 0 && regla.tipo === 'piano' && n >= CLICKS_PERILLA) ir(destino());
        break;
      case 'cancion':      // carrusel de canciones: girar recorre (apretar la perilla no elige: se elige con el botón de color); a la izquierda de la primera, vuelve
        if (!window.Carrusel) break;
        if (dir > 0) window.Carrusel.siguiente();
        else if (dir < 0) { if (!window.Carrusel.anterior() && regla.atras) ir(regla.atras); }
        break;
      case 'tabs':
        if (grupo.perilla) {            // la perilla recorre las tabs; en los extremos pasa a la pantalla de al lado
          const i = grupo.paginas.indexOf(pagina);
          if (dir >= 0) { if (i < grupo.paginas.length - 1) cambiarTab(i + 1); else if (!bloqueada()) ir(grupo.siguiente); }
          else if (i > 0) cambiarTab(i - 1); else ir(grupo.atras);
          break;
        }
        if (dir >= 0 && n >= CLICKS_PERILLA) { if (!bloqueada()) ir(grupo.siguiente); }
        else if (dir < 0 && grupo.atras) ir(grupo.atras);
        break;
      default:
    }
  }

  let tRespuesta = 0, timerArpegio = null;
  const avisarInteraccion = () => {};      // la música de fondo no se pausa al interactuar (solo se calla en los pianos y en la creación de la canción)
  function conBoton(n) {
    avisarInteraccion();
    if (/^(cualquierBoton|pads)$/.test(regla.tipo)) window.Efectos.elegir();
    switch (regla.tipo) {
      case 'inicio': ir('bienvenido.html'); break;
      case 'pads': break;      // núcleo 3 se pasa con la perilla
      case 'perilla': if (window.alBoton) window.alBoton(n); break;      // AI Duet: los botones tocan el pianito
      case 'cualquierBoton': ir(destino()); break;
      case 'botones4': {      // 4 pads en pantalla = 4 botones, cada uno con el suyo: rosa, cian, amarillo y verde (el de más a la derecha)
        const pads = document.querySelectorAll('.eq-pad');
        const lugar = [1, 2, 3, 7].indexOf(n);
        if (lugar < 0 || !pads[lugar]) break;
        tocar(pads[lugar]);
        pulsaciones += 1;
        clearTimeout(timerPads);
        if (pulsaciones >= PULSACIONES_PADS) timerPads = setTimeout(() => ir(destino()), PAUSA_PADS_MS);
        break;
      }
      case 'piano': {      // cada botón toca un arpegio de 8 notas sobre el acorde de un grado de Do mayor (botón 1 = Do, 2 = Re, ... 8 = Do agudo)
        const teclas = document.querySelectorAll('.pianito__blanca');
        if (!teclas.length) break;
        const raiz = 3 + Math.min(n, BOTONES_PIANO);                  // tecla blanca 4 = Do4 (de Fa3 a Si5)
        const dibujo = [0, 2, 4, 7, 9, 7, 4, 2];                       // fundamental, 3ª, 5ª, 8ª, 10ª y de vuelta: arpegio de tríada
        clearTimeout(timerArpegio); timerArpegio = null;
        dibujo.forEach((paso, i) => {
          let k = raiz + paso;
          while (k >= teclas.length) k -= 7;                           // si se pasa del último Si, baja una octava (mismas notas del acorde)
          setTimeout(() => tocar(teclas[k]), i * 85);
        });
        break;
      }
      case 'practica1': {      // cada card se da vuelta con el botón de SU color (la perilla es la que sigue)
        const cards = [...document.querySelectorAll('.mp-card')];
        const c = cards.find((el) => botonDeColor(el.className.replace(/violeta/i, 'rosa')) === n);   // la card violeta (NSynth) es el botón MAGENTA
        if (c) c.click();
        else if (!cards.some((el) => botonDeColor(el.className))) { if (n <= cards.length) tecla(n); }   // cards sin color: botones 1, 2, 3
        break;
      }
      case 'creacion': {       // los 4 pads de colores de la pantalla: cada uno suena con el botón de su color
        const pad = [...document.querySelectorAll('.cc-pad')].find((el) => botonDeColor(el.textContent) === n);
        if (pad) tecla(pad.dataset.pad);
        break;
      }
      case 'cancion': {        // cada canción se elige con el botón del color de su card
        const cards = [...document.querySelectorAll('.ec-card')];
        const c = cards.find((el) => { const im = el.querySelector('.ec-elegir img'); return im && botonDeColor(im.getAttribute('src')) === n; });
        if (c) c.click();
        break;
      }
      case 'quiz':
        if (!quizRespondida()) {      // cada opción se elige con el botón de su color
          const idx = [...document.querySelectorAll('.qh-op')].findIndex((el) => botonDeColor(el.className) === n);
          if (idx >= 0) { tecla(idx + 1); tRespuesta = performance.now(); setTimeout(ledsQuiz, 60); }
        }
        break;
      default:
    }
  }

  function manejar(ev) {
    if (ev.nombre === 'FADER') return conFader(ev.valor);
    if (ev.nombre === 'JACK') return conJack(ev.valor);
    if (enGracia() || navegando) return;
    switch (ev.nombre) {
      case 'PERILLA': {
        const v = String(ev.valor).toUpperCase();
        if (v === 'DER') conPerilla(1);
        else if (v === 'IZQ') conPerilla(-1);
        else if (v === 'CLICK') { if (regla.tipo === 'inicio') ir('bienvenido.html'); else conPerilla(0); }
        break;
      }
      case 'ENC': conPerilla(ev.valor >= 0 ? 1 : -1); break;      // formato viejo (consola v3)
      case 'OK':                                                   // formato viejo (consola v3)
        if (regla.tipo === 'inicio') ir('bienvenido.html'); else conPerilla(0);
        break;
      case 'BOTON_ON': conBoton(ev.valor); break;
      default:
    }
  }

  // ===================== MENSAJES DEL CONTENEDOR =====================
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent) return;
    const d = e.data;
    if (!d || d.fuente !== 'consola') return;
    if (d.tipo === 'estado' && d.estado) {
      if (d.estado.fader != null) {
        hw.fader = d.estado.fader;
        try { sessionStorage.setItem(CLAVE_FADER, String(d.estado.fader)); } catch (e) { /* nada */ }
        if (anclaFader == null) { anclaFader = d.estado.fader; ultimoFader = d.estado.fader; }
        if (regla.tipo === 'tabs') {      // al arrancar la pantalla la tab ya es la que corresponde a donde está el deslizante
          const z = zonaDeslizante(hw.fader, grupo.paginas.length, null);
          if (z !== grupo.paginas.indexOf(pagina)) cambiarInstantaneo(z);
          moverPulgar(hw.fader);
        }
      }
      if (regla.tipo === 'tabs') confirmarInicial();
      if (d.estado.jack != null) { hw.jack = d.estado.jack; cableAfuera = d.estado.jack !== 1; }
      // cierre: si el cable ya estaba desenchufado no hay nada que desconectar
      if (regla.tipo === 'cableFuera' && d.estado.jack === 0 && !navegando) setTimeout(() => { if (!navegando) ir('index.html'); }, 3000);
    } else if (d.tipo === 'evento') manejar(d);
  });

  // Al abrir la pantalla: pedir el estado actual y dejar prendidos solo los LEDs que invitan a actuar.
  enviar({ tipo: 'hola', pagina });
  if (regla.tipo === 'tabs') ledsTabs();
  else if (regla.tipo === 'quiz') ledsQuiz();
  else leds(regla.leds || {});

  // Para depurar desde la consola del navegador (F12): Consola.simular('PERILLA:DER')
  window.Consola = {
    pagina, regla,
    simular(linea) {
      const [nombre, ...r] = String(linea).split(':');
      const t = r.join(':');
      manejar({ nombre: nombre.toUpperCase(), valor: t !== '' && !Number.isNaN(Number(t)) ? Number(t) : t });
    },
  };
})();

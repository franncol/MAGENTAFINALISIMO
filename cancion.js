/*
  Creá tu canción (crea-cancion.html), en una sola página con tres fases:
    2 · la persona toca 4 notas con los pads: cada pad dispara la siguiente nota de la canción (el ritmo es el original,
        no depende de cuándo se aprieta),
    3 · carga: la IA "termina" la canción (las notas que van apareciendo mientras avanza la barra),
    4 · la canción completa suena sobre el piano roll con su ritmo original; se puede escuchar de nuevo o probar otra.
  Las notas (midi + duración) de cada canción están en canciones.js.
*/
(() => {
  'use strict';
  const X0 = 24;            // x donde empieza el piano roll
  const ANCHO = 1090;       // ancho del piano roll disponible para toda la canción (px)
  const Y_MIN = 16, Y_MAX = 267;

  let cancion = CANCIONES[0];
  try { cancion = CANCIONES.find((c) => c.id === sessionStorage.getItem('cancionElegida')) || CANCIONES[0]; } catch (e) { /* nada */ }

  const $ = (id) => document.getElementById(id);
  const fases = { 2: $('f2'), 3: $('f3'), 4: $('f4') };
  let fase = 2;
  const timers = new Set();
  const espera = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };

  document.querySelectorAll('[data-titulo]').forEach((e) => { e.textContent = cancion.titulo; });
  document.querySelectorAll('[data-artista]').forEach((e) => { e.textContent = cancion.artista; });
  document.title = `${cancion.titulo} | Google Magenta`;

  // ---------- la canción en el piano roll: cada nota arranca cuando termina la anterior ----------
  const total = cancion.notas.reduce((s, n) => s + n.duracion + (n.pausa || 0), 0);
  const PX = Math.min(150, ANCHO / total);                    // px por segundo
  let acum = 0;
  const notas = cancion.notas.map((n) => {
    acum += n.pausa || 0;
    const nota = { midi: n.midi, dur: n.duracion, t: acum, x: X0 + acum * PX, w: Math.max(12, n.duracion * PX - 4) };
    acum += n.duracion;
    return nota;
  });
  const usuario = notas.slice(0, 4);
  const ia = notas.slice(4);
  const N_IA = ia.length;      // cuántas notas pone la IA depende de la canción (no siempre 25)
  $('cuenta3').textContent = `Notas generadas: 0 / ${N_IA}`;
  $('cuenta4').textContent = `Notas generadas: ${N_IA} / ${N_IA}`;
  $('n-ia').textContent = `${N_IA} de la IA`;
  const finX = X0 + total * PX;
  const mMin = Math.min(...notas.map((n) => n.midi)), mMax = Math.max(...notas.map((n) => n.midi));
  const yDe = (midi) => Y_MAX - ((midi - mMin) / Math.max(1, mMax - mMin)) * (Y_MAX - Y_MIN);

  // ---------- sonido ----------
  let ctx = null;
  function audio() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // Sonido de teclado (sintetizador de cumbia): dos dientes de sierra apenas desafinados, filtro que se cierra y ataque corto.
  // Es el mismo timbre para las notas de la persona y para las de la IA.
  // `cuando`: instante en el reloj del audio (ctx.currentTime) en el que arranca; sin él suena ya.
  // Devuelve los osciladores para poder cortarlos si se vuelve a reproducir.
  function sonar(midi, quien, dur, cuando) {
    const c = audio(); if (!c) return [];
    const t = cuando != null ? cuando : c.currentTime;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const largo = Math.max(0.18, dur);
    const fin = t + largo + 0.12;
    const filtro = c.createBiquadFilter();
    filtro.type = 'lowpass'; filtro.Q.value = 2;
    filtro.frequency.setValueAtTime(Math.min(7000, f * 9), t);
    filtro.frequency.exponentialRampToValueAtTime(Math.max(500, f * 2.2), t + largo);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.008);
    g.gain.setTargetAtTime(0.12, t + 0.03, 0.12);
    g.gain.setValueAtTime(0.07, t + largo);
    g.gain.exponentialRampToValueAtTime(0.0001, fin);
    filtro.connect(g); g.connect(c.destination);
    return [-7, 7].map((cents) => {
      const o = c.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents;
      o.connect(filtro); o.start(t); o.stop(fin + 0.05);
      return o;
    });
  }
  // ---------- piano roll ----------
  function armarRoll(roll) {
    roll.innerHTML = '';
    for (let k = 0; k < 9; k++) {
      const l = document.createElement('div');
      l.className = 'lin'; l.style.left = (24 + k * 142.5) + 'px';
      roll.appendChild(l);
    }
    const cab = document.createElement('div');
    cab.className = 'cabezal'; cab.style.left = X0 + 'px';
    roll.appendChild(cab);
    return cab;
  }
  function ponerNota(roll, n, quien, sinAnim) {
    const el = document.createElement('div');
    el.className = `nota ${quien}`;
    el.style.left = n.x + 'px'; el.style.top = yDe(n.midi) + 'px'; el.style.width = n.w + 'px';
    if (sinAnim) el.style.animation = 'none';
    roll.insertBefore(el, roll.querySelector('.cabezal'));
    return el;
  }
  const rolls = { 2: $('roll2'), 3: $('roll3'), 4: $('roll4') };
  const cabezales = { 2: armarRoll(rolls[2]), 3: armarRoll(rolls[3]), 4: armarRoll(rolls[4]) };
  cabezales[2].style.transition = 'left .3s cubic-bezier(.16, 1, .3, 1)';

  // ---------- cambio de fase ----------
  function irFase(n) {
    const sale = fases[fase];
    sale.classList.add('sale'); sale.classList.remove('on');
    espera(500, () => sale.classList.remove('sale'));
    fase = n;
    fases[n].classList.add('on');
    if (n === 3) iniciarCarga();
    if (n === 4) iniciarFinal();
  }

  // ---------- fase 2: disparar las 4 primeras notas ----------
  let tocadas = 0;
  function presionar(i) {
    const pad = document.querySelector(`.cc-pad[data-pad="${i + 1}"]`);
    if (pad) { pad.classList.add('toca'); espera(140, () => pad.classList.remove('toca')); }
    if (fase !== 2 || tocadas >= 4) return;
    audio();
    const n = usuario[tocadas];
    tocadas++;
    ponerNota(rolls[2], n, 'vos');
    sonar(n.midi, 'vos', n.dur);
    cabezales[2].style.left = (n.x + n.w + 6) + 'px';
    $('cuenta2').textContent = `Tus notas: ${tocadas} / 4`;
    if (tocadas === 4) espera(450, () => irFase(3));
  }

  // ---------- fase 3: la IA completa la canción (carga) ----------
  // Avance irregular, como una carga real: tramos rápidos, pausas y un final que se frena.
  const ETAPAS = [
    { a: 0.15, ms: 150 }, { hold: 30 },
    { a: 0.45, ms: 250 }, { hold: 60 },
    { a: 0.75, ms: 250 }, { hold: 40 },
    { a: 0.95, ms: 200 }, { hold: 40 },
    { a: 1, ms: 120 },
  ];  const suave = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
  function iniciarCarga() {
    armarRoll(rolls[3]);
    usuario.forEach((n) => ponerNota(rolls[3], n, 'vos', true));
    const cab = rolls[3].querySelector('.cabezal');
    cab.style.transition = 'left .25s ease-out';
    cab.style.left = (usuario[3].x + usuario[3].w + 6) + 'px';
    let hechas = 0;
    const barra = $('barra');
    let i = 0, desde = 0, tIni = performance.now();
    let prog = 0;
    function paso() {
      if (fase !== 3) return;
      const e = ETAPAS[i];
      const dt = performance.now() - tIni;
      if (e.hold != null) {
        if (dt >= e.hold) { i++; tIni = performance.now(); }
      } else {
        const k = Math.min(1, dt / e.ms);
        prog = desde + (e.a - desde) * suave(k);
        if (k >= 1) { desde = e.a; i++; tIni = performance.now(); }
      }
      barra.style.width = (prog * 100) + '%';
      const terminado = i >= ETAPAS.length;
      const debe = terminado ? N_IA : Math.min(N_IA, Math.floor(prog * (N_IA + 0.99)));      // al terminar las barras, salen todas las que falten
      while (hechas < debe) {
        const n = ia[hechas];
        ponerNota(rolls[3], n, 'ia');
        cab.style.left = (n.x + n.w + 6) + 'px';
        hechas++;
      }
      $('cuenta3').textContent = `Notas generadas: ${hechas} / ${N_IA}`;
      if (terminado) { espera(120, () => irFase(4)); return; }
      requestAnimationFrame(paso);
    }
    requestAnimationFrame(paso);
  }

  // ---------- fase 4: la canción suena con su ritmo original ----------
  let rafPlay = 0;
  let activos = [];         // osciladores agendados de la reproducción en curso
  // En toda la creación (tocar las notas, carga de la IA y canción final) la música de fondo no suena; vuelve al salir de la pantalla.
  try { window.parent.postMessage({ fuente: 'pagina', tipo: 'musica', suena: false }, '*'); } catch (e) { /* nada */ }
  function iniciarFinal() {
    // la perilla (gif) aparece después de un rato, con la canción ya sonando
    espera(7000, () => document.documentElement.classList.add('perilla-lista'));
    armarRoll(rolls[4]);
    notas.forEach((n, k) => { n.el = ponerNota(rolls[4], n, k < 4 ? 'vos' : 'ia', true); });
    espera(250, reproducir);
  }
  function reproducir() {
    if (fase !== 4) return;
    cancelAnimationFrame(rafPlay);
    const cab = rolls[4].querySelector('.cabezal');
    cab.style.transition = 'none';
    notas.forEach((n) => n.el.classList.remove('suena'));
    activos.forEach((o) => { try { o.stop(); } catch (e) { /* ya terminó */ } });
    activos = [];
    const c = audio(); if (!c) return;
    // Todas las notas se agendan de una vez en el reloj del audio (no dependen de timers ni de cuadros):
    // el ritmo es exacto aunque la pestaña o el navegador se atrasen.
    const ini = c.currentTime + 0.12;
    notas.forEach((n, k) => { activos.push(...sonar(n.midi, k < 4 ? 'vos' : 'ia', n.dur, ini + n.t)); });
    // La parte visual (cabezal y notas iluminadas) se lee de ese mismo reloj.
    const sigue = () => {
      const t = Math.max(0, c.currentTime - ini);
      cab.style.left = Math.min(X0 + t * PX, finX) + 'px';
      notas.forEach((n) => n.el.classList.toggle('suena', t >= n.t && t < n.t + Math.max(0.18, n.dur)));
      if (t < total + 0.3) rafPlay = requestAnimationFrame(sigue);
    };
    rafPlay = requestAnimationFrame(sigue);
  }
  function otraCancion() { irA('elegi-cancion.html'); }

  // ---------- controles ----------
  document.querySelectorAll('.cc-pad').forEach((p, i) => p.addEventListener('pointerdown', (e) => { e.stopPropagation(); presionar(i); }));
  $('repetir').addEventListener('click', (e) => { e.preventDefault(); reproducir(); });
  $('otra').addEventListener('click', (e) => { e.preventDefault(); otraCancion(); });
  $('cambiar').addEventListener('click', (e) => { e.preventDefault(); irA('elegi-cancion.html'); });
  document.addEventListener('keydown', (e) => {
    if (!/^[1-4]$/.test(e.key)) return;
    const n = Number(e.key);
    if (fase === 2) presionar(n - 1);
    else if (fase === 4) { if (n === 2) reproducir(); else if (n === 3) otraCancion(); }      // cian: escuchar de nuevo · amarillo: elegir otra canción
  });
  // Con la canción lista, un clic del mouse en cualquier lugar (fuera de los botones) también sigue al progreso.
  document.addEventListener('click', (e) => { if (fase === 4 && !e.target.closest('a')) irA('progreso-3.html'); });
  // La perilla (consola.js): en la fase 2 vuelve a elegir canción; con la canción lista, sigue al progreso (girar o apretar).
  window.creacionPerilla = (dir) => {
    if (fase === 2 && dir <= 0) irA('elegi-cancion.html');
    else if (fase === 4) { if (dir >= 0) irA('progreso-3.html'); else otraCancion(); }
  };
  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafPlay); timers.forEach(clearTimeout);
    activos.forEach((o) => { try { o.stop(); } catch (e) { /* ya terminó */ } });
  });
})();

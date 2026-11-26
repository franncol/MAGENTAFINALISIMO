/*
  Los tres canales de entrada (canales.html): cada pestaña suena según lo que dice su texto, en bucle mientras está abierta.
    MIDI  · "Notas, ritmo y fuerza. No el sonido." -> una frase de notas sueltas (como las barras del gráfico), con distinta fuerza,
            tocadas con un timbre seco y simple: se oye qué nota, cuándo y qué tan fuerte, pero no hay un instrumento real.
    AUDIO · "Sonidos reales o tarareos."           -> un tarareo: voz con vibrato y formantes, notas que se deslizan entre sí.
    TEXTO · sin sonido.
  consola.js llama a window.alCambiarPestana(id) al abrir la pantalla y en cada cambio de pestaña. Todo se agenda en el reloj
  del audio (ctx.currentTime), así el ritmo no depende de timers. Mientras suena una pestaña se baja la música de fondo.
*/
(() => {
  'use strict';
  const frec = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let ctx = null, maestro = null, activa = null, timer = 0, token = 0;

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      maestro = ctx.createGain();
      maestro.gain.value = 0.5;
      maestro.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const fondo = (suena) => { try { window.parent.postMessage({ fuente: 'pagina', tipo: 'musica', suena }, '*'); } catch (e) { /* nada */ } };

  // ---------- MIDI: [inicio (s), nota, duración (s), fuerza 0-1] ----------
  const FRASE_MIDI = [
    [0.00, 55, 0.50, 0.45], [0.63, 64, 0.34, 0.80], [1.08, 60, 0.60, 0.60],
    [1.80, 72, 0.42, 1.00], [1.83, 64, 0.50, 0.70], [2.46, 67, 0.34, 0.90],
  ];
  const VUELTA_MIDI = 3.6;
  function notaMidi(t, m, dur, fuerza, salida) {
    const f = frec(m);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05 + 0.2 * fuerza, t + 0.006);          // ataque seco; la fuerza cambia el volumen
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass'; filtro.frequency.value = 900 + 3200 * fuerza; filtro.Q.value = 0.7;   // y también qué tan brillante suena
    filtro.connect(g); g.connect(salida);
    ['square', 'triangle'].forEach((tipo, k) => {
      const o = ctx.createOscillator();
      o.type = tipo; o.frequency.value = f;
      const gm = ctx.createGain(); gm.gain.value = k ? 1 : 0.35;
      o.connect(gm); gm.connect(filtro);
      o.start(t); o.stop(t + dur + 0.12);
    });
  }
  function cicloMidi(t0, salida) {
    FRASE_MIDI.forEach(([ini, m, dur, fuerza]) => notaMidi(t0 + ini, m, dur, fuerza, salida));
    return VUELTA_MIDI;
  }

  // ---------- AUDIO: tarareo con notas que se deslizan ----------
  const FRASE_AUDIO = [[57, 0.55], [60, 0.45], [64, 0.5], [62, 0.4], [60, 0.45], [57, 0.35], [59, 0.7]];   // [nota, duración]
  const VUELTA_AUDIO = 4.2;
  function cicloAudio(t0, salida) {
    const fin = t0 + FRASE_AUDIO.reduce((s, n) => s + n[1], 0) + 0.2;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const vib = ctx.createOscillator(), vg = ctx.createGain();            // vibrato de voz (se instala después del ataque)
    vib.frequency.value = 5.4; vg.gain.setValueAtTime(0, t0); vg.gain.linearRampToValueAtTime(5, t0 + 0.5);
    vib.connect(vg); vg.connect(o.detune);
    const voz = ctx.createGain();
    voz.gain.setValueAtTime(0.0001, t0);
    voz.gain.linearRampToValueAtTime(0.22, t0 + 0.12);
    voz.gain.setValueAtTime(0.22, fin - 0.25);
    voz.gain.linearRampToValueAtTime(0.0001, fin);
    // formantes de una "a" cerrada (tarareo): dos filtros de banda en paralelo
    [[650, 5, 1], [1100, 6, 0.55]].forEach(([fq, q, ganancia]) => {
      const bp = ctx.createBiquadFilter(), gb = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q; gb.gain.value = ganancia;
      o.connect(bp); bp.connect(gb); gb.connect(voz);
    });
    voz.connect(salida);
    let t = t0;
    FRASE_AUDIO.forEach(([m, dur], k) => {
      const f = frec(m);
      if (k === 0) o.frequency.setValueAtTime(f, t);
      else { o.frequency.setValueAtTime(frec(FRASE_AUDIO[k - 1][0]), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.1); }   // se desliza a la nota siguiente
      t += dur;
    });
    o.start(t0); vib.start(t0); o.stop(fin + 0.05); vib.stop(fin + 0.05);
    return VUELTA_AUDIO;
  }

  // ---------- control ----------
  function parar() {
    token++;
    clearTimeout(timer);
    if (!activa) return;
    const s = activa; activa = null;
    try {
      const t = ctx.currentTime;
      s.gain.cancelScheduledValues(t); s.gain.setValueAtTime(s.gain.value, t); s.gain.linearRampToValueAtTime(0.0001, t + 0.15);
      setTimeout(() => { try { s.disconnect(); } catch (e) { /* nada */ } }, 400);
    } catch (e) { /* nada */ }
  }
  function arrancar(ciclo) {
    if (!audio()) return;
    const mio = token;
    const salida = ctx.createGain(); salida.gain.value = 1; salida.connect(maestro);
    activa = salida;
    const siguiente = (t0) => {
      if (mio !== token) return;
      const vuelta = ciclo(t0, salida);
      const prox = t0 + vuelta;
      timer = setTimeout(() => siguiente(prox), Math.max(0, (prox - ctx.currentTime - 0.4) * 1000));      // agenda el próximo ciclo antes de que termine
    };
    siguiente(ctx.currentTime + 0.25);
  }

  window.alCambiarPestana = (id) => {
    parar();
    if (id === 'canales-midi') { fondo(false); arrancar(cicloMidi); }
    else if (id === 'canales-audio') { fondo(false); arrancar(cicloAudio); }
    else fondo(true);
  };
  window.addEventListener('pagehide', parar);
})();

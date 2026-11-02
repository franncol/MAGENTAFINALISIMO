/*
  Canciones de la actividad "Creá tu música".
  Cada canción tiene 29 notas { midi, duracion, pausa } (60 = Do central, tiempos en segundos):
    - las 4 primeras son las que la persona dispara con los pads,
    - las 25 siguientes las "completa la IA" (Piano Genie).
  El ritmo es el original y cae en la grilla del compás 4/4 del tema: cada nota arranca en su tiempo, dura lo que dura en el MIDI
  (las largas se sostienen) y deja el silencio real hasta la siguiente (`pausa` es el silencio antes de la nota).
  Los pads no cambian el ritmo.
  Para cambiar una melodía alcanza con reemplazar su lista: el piano roll, la carga y la reproducción se arman solos.
*/
const n = (midi, duracion, pausa = 0) => ({ midi, duracion, pausa });      // pausa: silencio (s) antes de la nota

const CANCIONES = [
  {
    id: 'nene',
    titulo: 'Amigos con derecho',
    artista: 'Nene malo',
    // Melodía instrumental (teclado) del arranque, 0:02.8 a 0:18.6 de la grabación.
    notas: [
      n(89, 0.32), n(90, 0.32), n(92, 0.31), n(85, 1.27), n(85, 0.32), n(84, 0.32),
      n(85, 0.32), n(87, 0.31), n(85, 1.27), n(73, 0.32), n(72, 0.31), n(68, 0.32),
      n(70, 0.63), n(73, 0.32, 0.94), n(72, 0.32), n(68, 0.32), n(70, 0.63), n(77, 0.31, 1.26),
      n(78, 0.32), n(80, 0.32), n(85, 1.26), n(85, 0.32), n(84, 0.32), n(85, 0.32),
      n(87, 0.32), n(85, 1.26), n(73, 0.32), n(72, 0.32), n(68, 0.32),
    ],
  },
  {
    id: 'lali',
    titulo: 'Baum Baum',
    artista: 'Lali',
    // Voz desde que arranca (0:00.35), 4/4 a 133.1 BPM: cada nota cae en la grilla de semicorcheas del tema.
    notas: [
      n(74, 0.225), n(74, 0.225), n(74, 0.225), n(76, 0.225), n(74, 0.225), n(79, 0.225),
      n(79, 0.113), n(79, 0.225, 0.338), n(79, 0.451), n(77, 0.225), n(76, 0.225), n(76, 0.225),
      n(74, 0.225), n(74, 0.225, 0.225), n(74, 0.225), n(74, 0.225), n(76, 0.225), n(74, 0.225),
      n(74, 0.225), n(74, 0.451), n(74, 0.451), n(74, 0.451), n(69, 0.451), n(74, 0.225, 0.451),
      n(74, 0.225), n(74, 0.225), n(76, 0.225), n(74, 0.225), n(79, 0.225),
    ],
  },
  {
    id: 'bieber',
    titulo: 'Beauty and a Beat',
    artista: 'Justin Bieber',
    // Melodía principal desde 1:20.5, tiempos tomados del MIDI (jsutin.mid, 120 BPM): cada nota arranca en su milisegundo exacto
    // (pausa = silencio hasta el comienzo real, negativa si pisa a la anterior; la duración es la original), así no se acumula desfasaje.
    notas: [
      n(67, 1.011), n(67, 0.964), n(67, 0.616), n(65, 0.245, 0.081), n(64, 0.151, 0.035), n(65, 0.278),
      n(64, 0.801), n(60, 0.232, 0.372), n(60, 0.129), n(67, 0.360, 0.220), n(65, 0.348, 0.105), n(64, 0.465, 0.001),
      n(62, 0.336, 0.022), n(60, 0.616, 0.362), n(60, 0.314, 0.545), n(60, 0.163, -0.001),n(67, 0.151, 0.221), n(65, 0.499, 0.093),
      n(64, 0.291, 0.013), n(62, 0.140, 0.335), n(60, 0.697, 0.384), n(64, 0.174, 0.243), n(65, 0.244, 0.047), n(64, 0.465),
      n(64, 0.384), n(60, 0.174, 0.801), n(65, 0.269, 0.604), n(67, 0.523, 0.091), n(60, 0.267, 0.476),
    ],
  },
];

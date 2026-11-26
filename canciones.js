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
    // Estribillo, desde 0:45.4 del MIDI (beauty.mid): 29 notas con la altura, el comienzo y la duración originales.
    notas: [
      n(72, 0.235), n(79, 2.810), n(77, 0.235, 0.235), n(76, 0.235), n(77, 0.235), n(76, 0.930),
      n(72, 0.240, 0.240), n(72, 0.230), n(79, 0.465), n(77, 0.470), n(76, 0.470), n(74, 0.470),
      n(74, 0.235), n(72, 0.700), n(72, 0.235, 0.475), n(72, 0.235), n(79, 0.465), n(77, 0.465),
      n(76, 0.470), n(74, 0.465), n(74, 0.230), n(72, 0.715), n(74, 0.235), n(76, 0.235),
      n(77, 0.235), n(76, 0.940), n(72, 0.470, 0.695), n(72, 0.235), n(79, 2.810),
    ],
  },
  {
    id: 'harry',
    titulo: 'Adore you',
    artista: 'Harry Styles',
    // Estribillo, desde 0:48.7 del MIDI (adoreyou.mid): 29 notas con la altura, el comienzo y la duración originales.
    notas: [
      n(75, 0.150), n(77, 0.300), n(79, 0.900, 0.150), n(87, 0.920), n(84, 0.300), n(82, 0.910),
      n(75, 0.152, 0.305), n(82, 0.303), n(79, 0.300), n(79, 0.150), n(77, 0.300), n(79, 0.605),
      n(77, 0.305), n(82, 0.302, 0.458), n(79, 0.300), n(79, 0.150), n(77, 0.305), n(79, 0.610),
      n(77, 0.305), n(75, 0.300, 0.900), n(75, 0.155), n(77, 0.310), n(79, 0.900, 0.155), n(87, 0.920),
      n(84, 0.300), n(82, 0.900), n(75, 0.153, 0.305), n(82, 0.305), n(79, 0.304),
    ],
  },
  {
    id: 'cerati',
    titulo: 'Adios',
    artista: 'Gustavo Cerati',
    // Estribillo, desde 0:53.6 del MIDI (adios.mid): 28 notas con la altura, el comienzo y la duración originales.
    notas: [
      n(71, 0.315), n(69, 0.315), n(71, 0.320), n(62, 0.640), n(62, 0.320), n(64, 0.320),
      n(66, 0.640), n(69, 0.640), n(73, 0.640, 2.230), n(74, 0.320), n(76, 0.635), n(78, 0.635),
      n(74, 0.640), n(73, 0.640), n(71, 0.640), n(69, 0.320), n(71, 0.320), n(69, 0.320),
      n(71, 0.320), n(62, 0.640), n(69, 0.320, 0.640), n(70, 0.315), n(69, 0.315), n(70, 0.315),
      n(72, 0.635), n(74, 0.320), n(76, 0.320), n(78, 1.920),
    ],
  },
  {
    id: 'miranda',
    titulo: 'Perfecta',
    artista: 'Miranda',
    // Estribillo, desde 1:15.1 del MIDI (perfecta.mid): 29 notas con la altura, el comienzo y la duración originales.
    notas: [
      n(69, 0.178), n(79, 0.350), n(77, 0.175), n(72, 0.175), n(69, 0.354), n(67, 0.177, 0.178),
      n(79, 0.356), n(77, 0.177), n(76, 0.352), n(72, 0.350), n(76, 0.708), n(77, 0.177),
      n(74, 0.700), n(76, 0.178), n(77, 0.177), n(76, 0.356), n(76, 0.177, 0.177), n(76, 0.178),
      n(76, 0.178), n(76, 0.175), n(77, 0.175), n(76, 0.350), n(76, 0.177, 0.177), n(76, 0.178),
      n(76, 0.177), n(76, 0.175), n(77, 0.175), n(76, 0.175), n(76, 0.175),
    ],
  },
  {
    id: 'chapa',
    titulo: 'Llorarás por mi',
    artista: 'Chapa C',
    // Estribillo, desde 0:21.9 del MIDI (lloraraspormi.mid): 29 notas con la altura, el comienzo y la duración originales.
    notas: [
      n(70, 0.325), n(75, 0.325), n(79, 0.162, 0.325), n(79, 0.163), n(79, 0.163), n(79, 0.162),
      n(79, 0.163), n(75, 0.162), n(75, 0.163), n(75, 0.327), n(75, 0.165), n(77, 0.330),
      n(75, 0.325), n(79, 0.162, 0.325), n(79, 0.163), n(79, 0.162), n(79, 0.163), n(79, 0.162),
      n(75, 0.163), n(75, 0.162), n(75, 0.325), n(75, 0.163), n(77, 0.325), n(75, 0.330),
      n(79, 0.162, 0.330), n(79, 0.163), n(79, 0.162), n(79, 0.163), n(79, 0.162),
    ],
  },
  {
    id: 'rihanna',
    titulo: 'We found love',
    artista: 'Rihanna',
    // Estribillo, desde 0:38.5 del MIDI (wefoundlove.mid): 29 notas con la altura, el comienzo y la duración originales.
    notas: [
      n(82, 0.235), n(82, 0.235), n(82, 0.235), n(82, 0.470), n(78, 0.230), n(78, 0.230),
      n(77, 0.480), n(78, 0.230), n(78, 0.465), n(80, 0.235), n(82, 0.235, 0.705), n(82, 0.235),
      n(82, 0.235), n(82, 0.460), n(78, 0.240), n(78, 0.240), n(83, 0.700), n(82, 0.700),
      n(78, 0.470), n(82, 0.235, 0.235), n(82, 0.230), n(82, 0.230), n(82, 0.480), n(78, 0.230),
      n(78, 0.230), n(77, 0.480), n(78, 0.230), n(78, 0.470), n(80, 0.240),
    ],
  },
];

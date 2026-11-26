# Magenta – Frecuencia Futura · Arduino (v13)

Abrir siempre `consola.html` (Chrome/Edge de escritorio, por https o localhost) → "Conectar" → elegir el puerto del Arduino.
Sketch: `consola_v11/consola_v11.ino` (carpeta y archivo deben llamarse igual).

## Conexiones
| Elemento | Pin |
|---|---|
| Perilla CLK / DT / SW | D2 / D3 / D4 |
| Jacks (en serie) | D5 → GND |
| Slider | A0 (ver sketch) |
| Botón rosa | D6 (n°1) |
| Botón cian | D7 (n°2) |
| Botón amarillo | D8 (n°3) |
| Botón naranja | D9 (n°4) |
| Botón violeta | D10 (n°5) |
| Botón azul | D11 (n°6) |
| Botón verde | D12 (n°7) |
| Botón blanco | D13 (n°8) |

No usar D0/D1 (USB).

## Cómo se maneja
- Núcleo 1: todo con la perilla; en MIDI / texto / audio (canales) las pestañas se cambian con el slider.
- Núcleo 2: cada slide/pestaña con el slider; para pasar de html o de pestaña se usa la perilla.
- Núcleo 3: botones por color, según el color que se ve en pantalla (cards, opciones del quiz, canciones, pads). Para pasar de pantalla se usa la perilla. La card NSynth (violeta en pantalla) se da vuelta con el botón MAGENTA.

## Slider: ajuste de sensibilidad
Sketch (`consola_v11.ino`): `FADER_ZONA_MUERTA` (4), `FADER_SUAVIZADO` (0.08), `FADER_MIN_MS` (30). Subir la zona muerta si todavía detecta golpes.
Web (`consola.js`): `BANDA_MUERTA`, `HISTERESIS_TABS`, `CONFIRMA_ZONA_MS` (140), `DESPLAZAMIENTO_MIN` (25), `VIAJE_TUTORIAL`, `VIAJE_CONTINUAR`.

## Diagnóstico
Mandar `DIAG` por el monitor serie muestra las lecturas crudas de la perilla (`RAW:`).

## Plano de botones
Arriba (izq→der): magenta D6, cian D7, amarillo D8, verde D12. Abajo: naranja D9, violeta D10, azul D11, blanco D13.
Si un botón no responde: Monitor Serie a 115200, apretalo y mirá que salga `BOTON_ON:n`. Al conectar debe decir `VERSION:11`.

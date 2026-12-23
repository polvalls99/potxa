# Potxa

El marcador de la potxa: els punts a la tele i cadascú apunta des del mòbil.

**https://polvalls99.github.io/potxa/**

## Com s'hi juga

1. A l'ordinador, obre la web, prem **Obre una sala** i envia la pantalla a la tele (tecla `F` per a pantalla completa).
2. Cada mòbil escaneja el QR i tria qui és. També pot haver-hi un sol mòbil que **apunta per tothom**, o barrejar-ho: qui no té mòbil, que li apunti un altre.
3. Poseu els jugadors en l'ordre de la taula, repasseu **Regles i rondes** i comenceu.
4. A partir d'aquí la web porta la partida i va preguntant: qui demana, quan s'ha jugat la ronda, quantes bases ha fet cadascú i quants punts sumen les cartes de qui l'ha clavada. L'últim jugador es dedueix i la ronda es tanca sola. **Desfés** treu l'última dada.

Cadascú apunta el seu des del seu mòbil. Per qui no el té obert, pregunta el mòbil que fa d'anotador (**Un sol mòbil per a tots**) o, si no n'hi ha, el de qualsevol. Sense cap mòbil, s'apunta des de l'ordinador.

## Punts

Clavar-la: 10 + 5 per base + el valor de les cartes guanyades (as 11, tres 10, rei 4, cavall 3, sota 2). Fallar: −5 per cada base de diferència. Les rondes van d'1 carta fins al màxim que permeten la baralla i els jugadors, el màxim es juga dos cops i es torna a baixar fins a 1. Es juga amb 48 cartes. Tot es pot canviar a **Regles i rondes**, i cada aparell recorda l'última configuració.

Al calaix **Anotar** (tecla `A`) es pot apuntar des del mateix ordinador. Al **Full**, tocant una ronda acabada, es corregeix.

## Sumar les cartes amb la càmera

Quan toca dir els punts de les cartes hi ha un botó de càmera. Amb la baralla ensenyada, es van passant les cartes per davant i s'apunten soles; com que cada carta és única, no es compta dos cops. Sense ensenyar-la, es fan una o més fotos. La web reconeix as, tres, rei, cavall i sota i en suma el valor. Amb **Ensenya-me la teva baralla** (cinc fotos, un sol cop) compara amb les cartes de casa i falla molt menys; les mostres es comparteixen amb els altres mòbils de la sala. Tocant la foto es corregeix el que calgui. Les fotos no surten del mòbil, només les mostres reduïdes de la baralla.

## Com està fet

- Web estàtica, sense compilar ni servidor propi. `js/game.js` són les regles, `js/store.js` l'estat compartit, `js/net.js` la connexió, `js/tv.js` i `js/phone.js` les pantalles.
- Els aparells es parlen per quatre servidors públics de MQTT alhora (Eclipse, EMQX, HiveMQ i Mosquitto). Els missatges van xifrats amb una clau que surt del codi de sala: qui té el codi hi entra, així que no és lloc per a res secret.
- Cada aparell guarda tota la partida. Si la tele es tanca o un mòbil perd la wifi, quan torna es posa al dia.
- `ai/`: xarxa pròpia de 141.000 paràmetres, entrenada amb imatges generades (`gen.py`, `gen2.py`, `train.py`, `train2.py`, `train3.py`) i executada en WebAssembly (`net.c`).

## Proves

```
npm test                          # regles i 300 partides a l'atzar
npm i --prefix /tmp/nm aedes ws playwright-core
DEPS=/tmp/nm node test/serve.mjs  # web i missatgeria locals
DEPS=/tmp/nm node test/match.mjs  # una partida sencera amb tele i quatre mòbils
```

## Crèdits

[mqtt.js](https://github.com/mqttjs/MQTT.js), [lit-html](https://lit.dev) i [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), amb les llicències a `vendor/`. Lletres Alfa Slab One i Bricolage Grotesque (OFL). Per entrenar el comptador s'han fet servir els dibuixos de cartes de [Basquetteur](https://commons.wikimedia.org/wiki/Category:Spanish_playing_cards) (CC BY-SA 3.0) i les fotos de COCO128 com a fons.

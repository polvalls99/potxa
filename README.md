# Potxa

El marcador de la potxa: els punts a la tele i cadascú apunta des del mòbil.

**https://polvalls99.github.io/potxa/**

## Com s'hi juga

1. A l'ordinador, obre la web, prem **Pantalla completa i so** i envia la pantalla a la tele. Ja no cal tornar-lo a tocar.
2. Cada mòbil escaneja el QR de la portada i tria qui és. El primer que hi entra porta el **comandament de la tele** (es pot passar a un altre). També pot haver-hi un sol mòbil que **apunta per tothom**, o barrejar-ho: qui no té mòbil, que li apunti un altre.
3. Cadascú es pot fer una foto, triar-ne una de la galeria o quedar-se un dels 42 personatges.
4. Poseu els jugadors en l'ordre de la taula, trieu l'estil (**Blocs**, **Tinta** o **Tapet**), repasseu **Regles i rondes** i comenceu.
5. A partir d'aquí la web porta la partida i va preguntant: qui demana, quan s'ha jugat la ronda, quantes bases ha fet cadascú i quants punts sumen les cartes de qui l'ha clavada. L'últim jugador es dedueix i la ronda es tanca sola. **Desfés** treu l'última dada.

Cadascú apunta el seu des del seu mòbil. Per qui no el té obert, pregunta el mòbil que fa d'anotador (**Un sol mòbil per a tots**) o, si no n'hi ha, el de qualsevol. Sense cap mòbil, s'apunta des de l'ordinador.

## Punts

Clavar-la: 10 + 5 per base + el valor de les cartes guanyades (as 11, tres 10, rei 4, cavall 3, sota 2). Fallar: −5 per cada base de diferència. Per defecte es puja d'1 a 8 cartes i es torna a baixar fins a 1 (16 rondes; amb 7 o 8 jugadors, fins a 6, que no hi ha cartes per a més); es pot triar un altre màxim, o només pujar, i també canviar-ho a mitja partida. Es juga amb 48 cartes. Tot es pot canviar a **Regles i rondes**, i cada aparell recorda l'última configuració.

A mitja partida es pot canviar fins a quantes cartes es puja i quantes rondes es fan (toca «Ronda X de Y»); el que ja s'ha jugat no canvia. L'últim que demana mai pot fer quadrar la suma: aquell número surt sempre bloquejat.

Idiomes: català i castellà. El codi té els textos en català i `js/es.js` en té la traducció; `test/idioma.mjs` avisa si en falta cap.


El marcador és sempre a baix de tot del mòbil: un toc l'obre sencer, amb la classificació, el gràfic i el full. Tocant una ronda acabada, es corregeix. Des del mateix ordinador es pot apuntar amb la tecla `A`.

## Cadascú, sempre igual

El primer cop poses el nom i tries la cara; a la partida següent, el mòbil et proposa **Entra com a…** i surts amb el mateix nom, personatge o foto i color. Ho recorden tots els aparells de la sala, així que si un mòbil ho ha perdut (l'iPhone esborra les dades de les webs que fa una setmana que no s'obren), li ho torna la tele o un altre mòbil només de posar-hi el nom.

## Historial i moments importants

Cada partida acabada queda a l'**historial de sempre**: victòries, encert, rècords i totes les partides. Compta per noms, encara que canvieu de sala, i només s'hi apunten les partides amb 5 rondes o més i almenys la meitat de les previstes. Es desa a cada aparell i es posa en comú amb els altres de la sala; només es passen partides on surten com a mínim dos dels qui hi juguen, perquè no es barregin colles. Se'n pot esborrar qualsevol.

A la tele surten pocs avisos i només al final: a falta de tres rondes si va just, a l'última ronda (qui pot atrapar qui, i amb quants punts) i quan canvia el primer al darrer terç. En acabar hi ha un resum curt abans del podi; un clic passa a l'escena següent.

## Sumar les cartes amb la càmera

En directe, sense fer fotos. La baralla Fournier de sempre ja ve apresa. Si en feu servir una altra, es configura abans de començar, a la línia **Baralla** del mòbil: demana els quatre asos, tresos, reis, cavalls i sotes, tots alhora o d'un en un, i després la resta. La baralla triada val per a tots els mòbils de la partida, i cada aparell recorda les que ha après.

Per comptar, es van passant totes les cartes per davant, a la mà, en ventall o a taula. Les que valen punts cauen a baix i les altres es descarten, però totes compten per dir quan ja s'han vist les que toquen («Vistes 21 de 24 cartes»). Com que sap quina carta és cadascuna, no en compta cap dos cops, i avisa si un altre jugador ja n'havia comptat alguna. Si en falta alguna ho diu, i ensenya totes les que ja ha vist. Tocant una carta comptada es treu, i també se'n poden afegir a mà. Mentre es compta, les cartes van caient també a la tele. La imatge de la càmera no surt mai del mòbil: a la tele hi arriben només els números, i allà es dibuixen amb la baralla pròpia de la web. Amb els altres mòbils es comparteix l'empremta de la baralla.

Cada carta es llegeix dos cops. La primera lectura la troba i la segona, amb imatges noves mirades d'una en una, només la dona per bona si es veu bé i sencera i surt la mateixa. Fins llavors no suma. Si ha passat massa de pressa, el mòbil pregunta si hi és.

## Com està fet

- Web estàtica, sense compilar ni servidor propi. `js/game.js` són les regles, `js/store.js` l'estat compartit, `js/net.js` la connexió, `js/tv.js` i `js/phone.js` les pantalles.
- Els aparells es parlen per quatre servidors públics de MQTT alhora (Eclipse, EMQX, HiveMQ i Mosquitto). Els missatges van xifrats amb una clau que surt del codi de sala: qui té el codi hi entra, així que no és lloc per a res secret. Les fotos dels jugadors es redueixen a 200×200, passen també xifrades d'un aparell a l'altre quan algú la necessita i no queden desades a cap servidor.
- Cada aparell guarda tota la partida. Si la tele es tanca o un mòbil perd la wifi, quan torna es posa al dia.
- `ai/`: dues xarxes pròpies i petites, executades en WebAssembly (`net.c`) dins del mòbil. La primera troba cada carta i en diu el contorn sencer encara que hi hagi dits al damunt. La segona en treu una empremta que es compara amb la de la baralla de casa. S'han entrenat amb escenes generades: els `gen*.py` i els `train*.py` per a la primera, els `emb*.py` per a la segona. `fournier.js` són les empremtes de la baralla de sèrie.

## Proves

```
npm test                          # regles i 300 partides a l'atzar
npm i --prefix /tmp/nm aedes ws playwright-core
DEPS=/tmp/nm node test/serve.mjs  # web i missatgeria locals
DEPS=/tmp/nm node test/match.mjs  # una partida sencera amb tele i quatre mòbils
DEPS=/tmp/nm SC=… node test/cam.mjs  # la càmera, amb imatges simulades (també baralla.mjs i viu.mjs)
DEPS=/tmp/nm node test/forats.mjs # xocs, talls de xarxa, gent que entra i surt
```

## Crèdits

[mqtt.js](https://github.com/mqttjs/MQTT.js), [lit-html](https://lit.dev) i [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), amb les llicències a `vendor/`. Lletres Archivo, Instrument Sans i Geologica (OFL, llicències a `fonts/`). Els personatges, les cartes i els sons estan fets expressament. Per entrenar el comptador s'han fet servir els dibuixos de cartes de [Basquetteur](https://commons.wikimedia.org/wiki/Category:Spanish_playing_cards) (CC BY-SA 3.0) i les fotos de COCO128 com a fons.

Corones: una per partida guanyada, de totes les que hi ha a l'historial (no només les de la sala). Surten a la sala, a «Qui ets?» i al podi. La persona es reconeix pel nom, sense comptar-hi accents, emojis ni el que hi hagi darrere d'una coma.

Avís de final (`js/sentencia.js`): «Ja és oficial» quan el pitjor cas del primer supera el millor del segon; «Gairebé sentenciada» a les tres últimes rondes si a la pràctica ja no l'atrapen.

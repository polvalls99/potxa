# Potxa

El marcador de la potxa: els punts a la tele i cadascú apunta des del mòbil.

**https://polvalls99.github.io/potxa/**

## Com s'hi juga

1. A l'ordinador, obre la web, prem **Obre una sala** i envia la pantalla a la tele (tecla `F` per a pantalla completa).
2. Cada mòbil escaneja el QR i tria qui és. També pot haver-hi un sol mòbil que **apunta per tothom**, o barrejar-ho: qui no té mòbil, que li apunti un altre.
3. Poseu els jugadors en l'ordre de la taula, repasseu **Regles i rondes** i comenceu.
4. A cada ronda es demana per torns. A qui reparteix se li ratlla el número que faria quadrar la suma. Després s'apunten les bases, una a una o al final, i es tanca la ronda quan quadra.

Al calaix **Anotar** (tecla `A`) es pot apuntar des del mateix ordinador. Al **Full**, tocant una ronda acabada, es corregeix.

## Comptar amb la càmera

Al costat de cada comptador hi ha una càmera. Escampes les cartes guanyades, la xarxa les compta i ho divideix entre els jugadors. Si s'equivoca, es toca la foto per treure o afegir una carta. La foto no surt del mòbil.

## Com està fet

- Web estàtica, sense compilar ni servidor propi. `js/game.js` són les regles, `js/store.js` l'estat compartit, `js/net.js` la connexió, `js/tv.js` i `js/phone.js` les pantalles.
- Els aparells es parlen per quatre servidors públics de MQTT alhora (Eclipse, EMQX, HiveMQ i Mosquitto). Els missatges van xifrats amb una clau que surt del codi de sala: qui té el codi hi entra, així que no és lloc per a res secret.
- Cada aparell guarda tota la partida. Si la tele es tanca o un mòbil perd la wifi, quan torna es posa al dia.
- `ai/`: xarxa pròpia de 134.000 paràmetres, entrenada amb imatges generades (`gen.py`, `train.py`) i executada en WebAssembly (`net.c`).

## Proves

```
npm test                          # regles i 300 partides a l'atzar
npm i --prefix /tmp/nm aedes ws playwright-core
DEPS=/tmp/nm node test/serve.mjs  # web i missatgeria locals
DEPS=/tmp/nm node test/match.mjs  # una partida sencera amb tele i quatre mòbils
```

## Crèdits

[mqtt.js](https://github.com/mqttjs/MQTT.js), [lit-html](https://lit.dev) i [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), amb les llicències a `vendor/`. Lletres Alfa Slab One i Bricolage Grotesque (OFL). Per entrenar el comptador s'han fet servir els dibuixos de cartes de [Basquetteur](https://commons.wikimedia.org/wiki/Category:Spanish_playing_cards) (CC BY-SA 3.0) i les fotos de COCO128 com a fons.

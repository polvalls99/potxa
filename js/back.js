// El botó d'enrere del mòbil tanca el que hi ha obert al damunt (un full o la càmera) en lloc de sortir de la sala.
// A l'iPhone no hi ha botó d'enrere i, a més, tocar l'historial del navegador fa que Safari torni a demanar permís per a la càmera: allà no es fa servir.
let close = null; export const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const layer = {
  open(fn) { if (!close && !IOS) history.pushState({ capa: 1 }, ''); close = fn; },
  done() { if (close) { close = null; if (!IOS && history.state?.capa) history.back(); } },
  forget() { close = null; },
};
addEventListener('popstate', () => { const f = close; close = null; f?.(); });

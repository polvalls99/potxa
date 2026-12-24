// El botó d'enrere del mòbil tanca el que hi ha obert al damunt (un full o la càmera) en lloc de sortir de la sala.
let close = null;
export const layer = {
  open(fn) { if (!close) history.pushState({ capa: 1 }, ''); close = fn; },
  done() { if (close) { close = null; if (history.state?.capa) history.back(); } },
  forget() { close = null; },
};
addEventListener('popstate', () => { const f = close; close = null; f?.(); });

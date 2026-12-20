// IIFE: the content script can be injected again on every click, so no top-level const.
(() => {
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const fmt = (seconds) => {
    const s = Math.round(seconds);
    const abs = Math.abs(s);
    return (s < 0 ? '-' : '') + Math.floor(abs / 60) + ':' + String(abs % 60).padStart(2, '0');
  };
  // Wheel slices run clockwise from the top pointer; this rotation lands slice `index` centered under it.
  const wheelStop = (index, count, turns = 4) => turns * 360 + ((360 - ((index + 0.5) * 360) / count) % 360);
  // Inverse of wheelStop: which slice sits under the top pointer at rotation `deg`.
  const wheelAt = (deg, count) => Math.floor((((-deg % 360) + 360) % 360) / (360 / count)) % count;
  const api = { shuffle, fmt, wheelStop, wheelAt };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.StandeeLogic = api;
})();

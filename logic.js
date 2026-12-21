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
  // One move through the speaking order: +1 / -1, or 'skip' to drop the current person from this standup.
  // idx === order.length means done. A move that changes nothing returns the same order and idx.
  const step = (order, idx, how) =>
    how === 'skip' ? { order: order.filter((_, i) => i !== idx), idx } : { order, idx: Math.max(0, Math.min(order.length, idx + how)) };
  // Saved standups ([{ at, limit, people: [{ name, seconds }] }]) as CSV, one row per person.
  const cell = (v) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const toCsv = (history) =>
    ['date,name,seconds,limit_seconds', ...history.flatMap((h) => h.people.map((p) => [h.at, p.name, p.seconds, h.limit].map(cell).join(',')))].join('\r\n') + '\r\n';
  const api = { shuffle, fmt, wheelStop, wheelAt, step, toCsv };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.StandeeLogic = api;
})();

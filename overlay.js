(() => {
  const existing = document.getElementById('standee-host');
  if (existing) {
    // Toolbar click toggles visibility; the × button removes it for good.
    existing.style.display = existing.style.display === 'none' ? '' : 'none';
    existing.dispatchEvent(new Event('standee:show')); // the first run pulls it back inside a window that shrank while hidden
    return;
  }

  const { shuffle, fmt, step } = globalThis.StandeeLogic;
  const anims = globalThis.StandeeAnims;
  const STYLES = { slot: 'Slot machine', cards: 'Cards', wheel: 'Wheel', dice: 'Dice', race: 'Race', balls: 'Lottery balls', pegs: 'Ball drop', claw: 'Claw machine', hat: 'Hat', terminal: 'Terminal', ducks: 'Rubber ducks', random: 'Random', none: 'None' };
  const LOGO = '<svg viewBox="20 14 64 100" width="12" height="18" aria-hidden="true"><circle cx="52" cy="34" r="16" fill="#4f7cff"/><rect x="28" y="54" width="48" height="46" rx="16" fill="#4f7cff"/><rect x="20" y="102" width="64" height="10" rx="5" fill="#c8a67a"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const host = document.createElement('div');
  host.id = 'standee-host';
  host.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'closed' }) // closed: page scripts and session recorders can't read the roster;
  document.documentElement.append(host);

  let roster = []; // [{ name, here }]
  let minutes = ''; // '' = no timer
  let style = 'random';
  let sound = true;
  let scale = 1; // whole-panel zoom set by the resize grip, so the animations scale with it
  let pos = null; // { left, top } after the user moves it; null = default top-right corner
  let audio = null; // AudioContext, created on the Start click (browsers block audio without a gesture)
  let run = null; // { order, idx, turnStart, runStart, endedAt, style, stage, anim }
  let mini = false;
  let ticker = null;

  const save = () => chrome.storage.local.set({ standee: { roster, minutes, style, sound, scale, pos } });
  const limit = () => (Number(minutes) > 0 ? Number(minutes) * 60 : 0);
  const done = () => run && run.idx >= run.order.length;

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font: inherit; color: inherit; }
    .card { position: relative; width: 280px; background: #1c1d22; color: #eceef2; border-radius: 14px;
      box-shadow: 0 10px 30px rgba(0,0,0,.35); font: 14px/1.4 system-ui, sans-serif; overflow: hidden; outline: none; }
    .grip { position: absolute; right: 0; bottom: 0; width: 18px; height: 18px; padding: 0; border-radius: 0 0 14px 0; cursor: nwse-resize; touch-action: none; z-index: 3;
      background: linear-gradient(135deg, transparent 50%, #4a4d58 50%, #4a4d58 58%, transparent 58%, transparent 70%, #4a4d58 70%, #4a4d58 78%, transparent 78%); }
    .grip:hover { background-color: transparent; filter: brightness(1.6); }
    header { display: flex; align-items: center; gap: 4px; padding: 8px 10px; background: #2a2c33; cursor: grab; user-select: none; }
    header b { flex: 1; font-weight: 700; letter-spacing: .02em; display: flex; align-items: center; gap: 6px; }
    .stage { position: relative; height: 150px; overflow: hidden; border-radius: 10px; background: #121317; }
    .stage.intro { cursor: pointer; }
    .stage.instant * { transition: none !important; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    select { background: #121317; border: 1px solid #3a3d47; border-radius: 8px; padding: 6px 8px; flex: 1; }
    .body { padding: 12px; display: grid; gap: 10px; }
    button { cursor: pointer; border: 0; border-radius: 8px; padding: 6px 10px; background: #34363f; }
    button:hover:not(:disabled) { background: #40434d; }
    button:disabled { opacity: .4; cursor: default; }
    button:focus-visible, input:focus-visible, .card:focus-visible { outline: 2px solid #8ab4ff; outline-offset: 1px; }
    .primary { background: #4f7cff; color: #fff; font-weight: 600; }
    .primary:hover:not(:disabled) { background: #6890ff; }
    .icon { background: none; padding: 2px 8px; font-size: 16px; line-height: 1; }
    .link { background: none; color: #9aa0ad; padding: 2px; justify-self: center; text-decoration: underline; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; max-height: 220px; overflow: auto; }
    ul li { display: flex; align-items: center; gap: 6px; }
    li label { flex: 1; display: flex; gap: 8px; align-items: center; padding: 3px 0; cursor: pointer; }
    input[type=text], input[type=number] { background: #121317; border: 1px solid #3a3d47; border-radius: 8px; padding: 6px 8px; width: 100%; }
    form, .row { display: flex; gap: 6px; align-items: center; }
    .row { white-space: nowrap; }
    .row input[type=number] { width: 90px; }
    .check { display: flex; gap: 8px; align-items: center; cursor: pointer; }
    .muted { color: #9aa0ad; margin: 0; font-size: 12px; }
    .name { margin: 0; min-height: 1.4em; font-size: 28px; font-weight: 800; text-align: center; word-break: break-word; }
    .timer { margin: 0; font-size: 36px; font-variant-numeric: tabular-nums; text-align: center; font-weight: 700; }
    .warn { color: #ffcc4d; }
    .over { color: #ff6b6b; }
    .bar { height: 6px; border-radius: 3px; background: #2a2c33; overflow: hidden; }
    .bar i { display: block; height: 100%; background: #3ddc97; transition: width .25s linear; }
    .bar.warn i { background: #ffcc4d; }
    .bar.over i { background: #ff6b6b; }
    .btns { display: flex; gap: 6px; }
    .btns button { flex: 1; }
    .center { text-align: center; }`;

  const setupBody = () => `
    <ul>${roster.map((p, i) => `<li>
      <label><input type="checkbox" data-i="${i}" ${p.here ? 'checked' : ''}> ${esc(p.name)}</label>
      <button class="icon" data-a="rm" data-i="${i}" aria-label="Remove ${esc(p.name)}">×</button></li>`).join('')}</ul>
    <form><input type="text" name="n" placeholder="Add a name" aria-label="Add a name" autocomplete="off"><button>Add</button></form>
    <label class="row">Minutes each <input type="number" data-k="min" min="0" step="0.5" value="${esc(minutes)}" placeholder="no timer"></label>
    <label class="row">Shuffle style <select data-k="style">${Object.entries(STYLES).map(([k, v]) => `<option value="${k}" ${k === style ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" data-k="sound" ${sound ? 'checked' : ''}> Sound: tick last 10s, ding at 0</label>
    <button class="primary" data-a="start" ${roster.some((p) => p.here) ? '' : 'disabled'}>Shuffle &amp; start</button>`;

  const runBody = () => {
    if (done()) {
      return `<p class="name">Done 🎉</p>
        <p class="muted center">${run.order.length} people in ${fmt((run.endedAt - run.runStart) / 1000)}</p>
        <div class="btns"><button data-a="stop">Edit roster</button><button class="primary" data-a="start">Again</button></div>`;
    }
    const { order, idx, anim } = run;
    // During the intro the controls are already live (pressing one skips the intro); only the name stays hidden.
    return `<p class="muted">${anim ? 'Shuffling… (click to skip)' : `Now speaking · ${idx + 1} of ${order.length}`}</p>
      ${run.stage ? '<div class="stage-slot"></div>' : ''}
      ${run.stage && run.style === 'wheel'
        // Screen readers get the settled name; the visible copy follows the pointer while the wheel turns.
        ? `<p class="name"><span class="sr" aria-live="polite">${anim ? '' : esc(order[idx])}</span><span class="live" aria-hidden="true">${esc(run.stage.s?.shown ?? '')}</span></p>`
        : `<p class="name" aria-live="polite">${anim || run.stepping ? '' : esc(order[idx])}</p>`}
      ${limit() ? `<p class="timer" role="timer">${fmt(limit())}</p><div class="bar"><i></i></div><p class="sr alert" aria-live="assertive"></p>` : ''}
      <div class="btns">
        <button data-a="prev" ${idx ? '' : 'disabled'}>← Prev</button>
        <button data-a="skip" title="Leave them out of this standup">Skip</button>
        <button class="primary" data-a="next">Next →</button>
      </div>
      <button class="link" data-a="stop">End standup</button>`;
  };

  const miniBody = () => (run && !done() ? `<div class="body"><p class="muted center">${esc(run.order[run.idx])} <span class="timer-mini"></span></p></div>` : '');

  function render() {
    const hadFocus = !!root.activeElement;
    root.innerHTML = `<style>${CSS}</style><div class="card" tabindex="-1" style="zoom:${scale}">
      <header><b>${LOGO} Standee</b>
        <button class="icon" data-a="mini" ${run?.anim ? 'disabled' : ''} aria-label="${mini ? 'Expand' : 'Minimize'}">${mini ? '▢' : '–'}</button>
        <button class="icon" data-a="close" aria-label="Close">×</button></header>
      <button class="grip" aria-label="Resize (arrow keys)" title="Drag to resize"></button>
      ${mini ? miniBody() : `<div class="body">${run ? runBody() : setupBody()}</div>`}</div>`;
    if (run?.stage) root.querySelector('.stage-slot')?.replaceWith(run.stage); // same element every render, so the visual keeps its state
    if (hadFocus) root.querySelector('.card').focus(); // keep arrow keys working after a re-render
    tick();
  }

  function beep(freq, length, volume) {
    if (!sound || !audio) return;
    const t = audio.currentTime;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    gain.connect(audio.destination);
    for (const f of [freq, freq * 1.5]) { // a fifth on top makes the ding bell-like; harmless on the short tick
      const osc = audio.createOscillator();
      osc.frequency.value = f;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + length);
    }
  }

  function tick() {
    if (!run || done() || run.anim || !limit()) return;
    const left = limit() - (Date.now() - run.turnStart) / 1000;
    const sec = Math.ceil(left);
    const warn = left > 0 && sec <= 10;
    for (const el of root.querySelectorAll('.timer, .timer-mini')) {
      el.textContent = (el.classList.contains('timer-mini') ? '· ' : '') + fmt(Math.ceil(left)); // ceil, like sec, so digits change with the ticks
      el.classList.toggle('warn', warn);
      el.classList.toggle('over', left <= 0);
    }
    const bar = root.querySelector('.bar');
    if (bar) {
      bar.firstChild.style.width = (left <= 0 ? 1 : Math.min(1, left / limit())) * 100 + '%';
      bar.classList.toggle('warn', warn);
      bar.classList.toggle('over', left <= 0);
    }
    if (run.cueFor !== run.turnStart) Object.assign(run, { cueFor: run.turnStart, lastSec: null, dinged: false }); // new turn
    if (warn && sec !== run.lastSec) {
      run.lastSec = sec;
      beep(sec <= 3 ? 1500 : 1100, 0.06, 0.12);
      if (!reduceMotion) root.querySelector('.timer')?.animate([{ scale: 1.15 }, { scale: 1 }], { duration: 300, easing: 'ease-out' });
    } else if (left <= 0 && !run.dinged) {
      run.dinged = true;
      beep(880, 1.6, 0.3);
      const alert = root.querySelector('.alert');
      if (alert) alert.textContent = "Time's up";
      if (!reduceMotion) {
        root.querySelector('.card').animate([{ boxShadow: '0 0 0 0 #ff6b6b' }, { boxShadow: '0 0 0 6px #ff6b6b' }, { boxShadow: '0 0 0 0 #ff6b6b' }], { duration: 500, iterations: 3 });
        root.querySelector('.timer')?.animate([0, -6, 6, -4, 4, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 450 });
      }
    }
  }


  async function start() {
    if (sound) (audio ||= new AudioContext()).resume();
    const order = shuffle(roster.filter((p) => p.here).map((p) => p.name));
    const keys = Object.keys(STYLES).filter((k) => k !== 'random' && k !== 'none');
    const pick = style === 'random' ? keys[Math.floor(Math.random() * keys.length)] : style;
    const stage = pick !== 'none' && order.length > 1 ? document.createElement('div') : null;
    if (stage) {
      stage.className = 'stage intro' + (reduceMotion ? ' instant' : '');
      stage.title = 'Click to skip';
      stage.instant = reduceMotion;
      stage.addEventListener('standee:pointer', (e) => {
        const live = root.querySelector('.name .live');
        if (live) live.textContent = e.detail;
      });
    }
    const r = (run = { order, idx: 0, runStart: Date.now(), turnStart: Date.now(), style: pick, stage, anim: !!stage });
    clearInterval(ticker);
    ticker = setInterval(tick, 250);
    render();
    if (!stage) return;
    await (r.intro = anims[pick].intro(stage, order).catch(() => {}));
    if (run !== r) return; // stopped or restarted mid-animation
    r.anim = false;
    stage.classList.remove('intro');
    stage.title = '';
    r.turnStart = r.runStart = Date.now(); // the clock starts when the first speaker lands
    render();
  }

  function skipAnims(stage) {
    stage.skipped = true;
    stage.getAnimations({ subtree: true }).forEach((a) => a.finish());
  }

  async function go(how) {
    if (run?.anim) {
      const r = run;
      skipAnims(r.stage);
      await r.intro; // start() lands the first speaker first, then this step applies
      if (run !== r) return;
    }
    if (!run || done()) return;
    const next = step(run.order, run.idx, how); // skip leaves the saved roster untouched
    if (next.order === run.order && next.idx === run.idx) return; // ← on the first speaker: keep their clock running
    Object.assign(run, next);
    run.turnStart = Date.now();
    if (done()) run.endedAt = Date.now();
    // Hold the big name back until the visual lands, so it doesn't give the pick away (the wheel shows its own live name).
    const hold = (run.stepping = run.stage && !done() && run.style !== 'wheel' ? {} : null);
    render();
    if (run.stage && !done()) anims[run.style].step(run.stage, run.order, run.idx).catch(() => {}).then(() => {
      if (!hold || run?.stepping !== hold) return;
      run.stepping = null;
      const name = root.querySelector('p.name');
      if (name) name.textContent = run.order[run.idx];
    });
    if (done() && !reduceMotion) anims.confetti(root.querySelector('.card'));
  }

  root.addEventListener('click', (e) => {
    const stage = e.target.closest('.stage');
    if (stage) skipAnims(stage);
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'close') { clearInterval(ticker); removeEventListener('resize', fit); host.remove(); }
    else if (a === 'mini') { mini = !mini; render(); }
    else if (a === 'rm') { roster.splice(Number(b.dataset.i), 1); save(); render(); }
    else if (a === 'start') start();
    else if (a === 'stop') { run = null; clearInterval(ticker); render(); }
    else if (a === 'prev') go(-1);
    else if (a === 'next') go(1);
    else if (a === 'skip') go('skip');
  });

  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.elements.n;
    const name = input.value.trim();
    if (name && !roster.some((p) => p.name === name)) { roster.push({ name, here: true }); save(); }
    render();
    root.querySelector('input[name=n]').focus();
  });

  root.addEventListener('change', (e) => {
    if (e.target.dataset.k === 'style') { style = e.target.value; save(); return; }
    if (e.target.dataset.k === 'sound') { sound = e.target.checked; save(); return; }
    if (e.target.type !== 'checkbox') return;
    roster[Number(e.target.dataset.i)].here = e.target.checked;
    save();
    root.querySelector('[data-a=start]').disabled = !roster.some((p) => p.here);
  });

  root.addEventListener('input', (e) => {
    if (e.target.dataset.k === 'min') { minutes = e.target.value; save(); }
  });

  // Keys only fire while focus is inside the overlay, so the page keeps its shortcuts.
  root.addEventListener('keydown', (e) => {
    if (e.target.classList.contains('grip')) {
      const d = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key];
      if (d) { e.preventDefault(); e.stopPropagation(); resize(scale + d); if (host.style.left) savePos(); else save(); }
      return;
    }
    if (!run || e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight' || (e.key === ' ' && e.target.tagName !== 'BUTTON')) go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });

  function savePos() {
    const r = host.getBoundingClientRect();
    pos = { left: Math.round(r.left), top: Math.round(r.top) };
    save();
  }

  // Move to (left, top), kept inside the window with at least the header showing.
  function place(left, top) {
    const { width } = host.getBoundingClientRect();
    Object.assign(host.style, {
      left: Math.max(0, Math.min(innerWidth - width, left)) + 'px',
      top: Math.max(0, Math.min(innerHeight - 40, top)) + 'px',
      right: 'auto',
    });
  }

  // After the window shrinks, pull a moved panel back in (the default corner is anchored right, so it stays in).
  function fit() {
    if (!host.style.left || host.style.display === 'none') return;
    const r = host.getBoundingClientRect();
    place(r.left, r.top);
  }
  addEventListener('resize', fit);
  host.addEventListener('standee:show', fit);

  function resize(k) {
    scale = Math.round(Math.max(0.75, Math.min(2.5, k)) * 100) / 100;
    root.querySelector('.card').style.zoom = scale;
    const r = host.getBoundingClientRect(); // keep it on screen when it grows near an edge
    if (r.right > innerWidth) Object.assign(host.style, { left: Math.max(0, innerWidth - r.width) + 'px', right: 'auto' });
    if (r.bottom > innerHeight) host.style.top = Math.max(0, innerHeight - r.height) + 'px';
  }

  root.addEventListener('pointerdown', (e) => {
    const card = root.querySelector('.card');
    if (!e.target.closest('button, input, label')) card.focus();
    if (e.target.classList.contains('grip')) {
      const grip = e.target;
      const r = host.getBoundingClientRect();
      // Pin the top-left corner so the panel grows toward the cursor.
      Object.assign(host.style, { left: r.left + 'px', top: r.top + 'px', right: 'auto' });
      const x0 = e.clientX, k0 = scale;
      grip.setPointerCapture(e.pointerId);
      const move = (ev) => resize(k0 * (r.width + ev.clientX - x0) / r.width);
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', () => { grip.removeEventListener('pointermove', move); savePos(); }, { once: true });
      return;
    }
    const header = e.target.closest('header');
    if (!header || e.target.closest('button')) return;
    const r = host.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    header.setPointerCapture(e.pointerId);
    const move = (ev) => place(ev.clientX - dx, ev.clientY - dy);
    header.addEventListener('pointermove', move);
    header.addEventListener('pointerup', () => { header.removeEventListener('pointermove', move); savePos(); }, { once: true });
  });

  chrome.storage.local.get('standee', (r) => {
    ({ roster = [], minutes = '', style = 'random', sound = true, scale = 1, pos = null } = r?.standee || {});
    render();
    if (pos) place(pos.left, pos.top);
  });
  render();
})();

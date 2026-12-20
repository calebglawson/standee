// Shuffle styles. Each style is { intro(stage, order), step(stage, order, idx) }:
// intro plays the full show and leaves the visual on idx 0; step is a quick transition to idx.
// The stage element lives for the whole standup and keeps each style's state in stage.s.
// stage.skipped (click to skip) and stage.instant (reduced motion) turn later animations into jumps.
(() => {
  const { shuffle, wheelStop, wheelAt } = globalThis.StandeeLogic;
  const COLORS = ['#4f7cff', '#ffcc4d', '#ff6b6b', '#3ddc97', '#b07cff', '#ff9f43', '#2ec4f1', '#ff7cc8'];
  const BOX = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);';
  const PILL = 'font-size:10px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:1px 6px;border-radius:999px;background:#ffcc4d;color:#1c1d22;';

  // "NEXT  Jane" line under the wheel and the die; empty on the last speaker.
  const nextCaption = (caption, name) => {
    caption.innerHTML = '';
    if (name === undefined) return;
    const tag = el(caption, `display:inline-block;margin-right:6px;${PILL}`, 'next');
    caption.append(tag, name);
  };

  const play = (stage, el, keyframes, opts) =>
    el.animate(keyframes, { fill: 'forwards', easing: 'ease-in-out', ...opts, ...((stage.skipped || stage.instant) && { duration: 0, delay: 0 }) }).finished;

  const el = (parent, css, text = '') => {
    const e = document.createElement('div');
    e.style.cssText = css;
    e.textContent = text;
    parent.append(e);
    return e;
  };

  // Start of every intro/step: jump any running animation to its end, and invalidate older steps' continuations.
  const settle = (stage) => {
    clearInterval(stage.flick);
    stage.getAnimations({ subtree: true }).forEach((a) => a.finish());
    stage.skipped = false;
    stage.seq = (stage.seq || 0) + 1;
    return stage.seq;
  };

  const slot = {
    H: 40,
    async intro(stage, order) {
      settle(stage);
      const { H } = slot;
      // Three rows visible, faded top and bottom; the middle row is the payline, the row below is up next.
      const win = el(stage, `${BOX}width:220px;height:${H * 3}px;overflow:hidden;border-radius:10px;background:#1c1d22;`);
      const reel = el(win, 'position:absolute;left:0;right:0;top:0;');
      // Ends with a blank row: above the payline means "already spoke", and at the start nobody has.
      const spin = [...shuffle(order), ...shuffle(order), ...shuffle(order), ...shuffle(order), ''];
      const items = [...spin, ...order].map((n) => el(reel, `height:${H}px;line-height:${H}px;text-align:center;font-size:22px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 44px;`, n));
      el(win, 'position:absolute;inset:0;pointer-events:none;background:linear-gradient(#1c1d22,transparent 38%,transparent 62%,#1c1d22);');
      const line = el(win, `position:absolute;left:0;right:0;top:${H}px;height:${H}px;pointer-events:none;border-radius:8px;box-shadow:inset 0 0 0 2px #4f7cff;`);
      const next = el(win, `position:absolute;right:8px;top:${H * 2 + 13}px;display:none;${PILL}`, 'next'); // shown by apply() once the reel lands
      stage.s = { reel, items, base: spin.length, pos: H - spin.length * H, next };
      await play(stage, reel, [{ transform: `translateY(${H}px)` }, { transform: `translateY(${stage.s.pos}px)` }], { duration: 2000, easing: 'cubic-bezier(.15,.75,.2,1.02)' });
      slot.apply(stage, order, 0);
      await play(stage, line, [{ boxShadow: 'inset 0 0 0 2px #4f7cff' }, { boxShadow: 'inset 0 0 0 4px #ffcc4d' }, { boxShadow: 'inset 0 0 0 2px #4f7cff' }], { duration: 400 });
    },
    apply(stage, order, idx) {
      const { items, base, next } = stage.s;
      items.slice(base).forEach((it, i) => { it.textContent = order[i] ?? ''; }); // Skip removes people, so clear rows past the end
      next.style.display = idx + 1 < order.length ? '' : 'none';
    },
    async step(stage, order, idx) {
      settle(stage);
      slot.apply(stage, order, idx);
      const from = stage.s.pos;
      stage.s.pos = slot.H - (stage.s.base + idx) * slot.H;
      await play(stage, stage.s.reel, [{ transform: `translateY(${from}px)` }, { transform: `translateY(${stage.s.pos}px)` }], { duration: 650, easing: 'cubic-bezier(.3,1.25,.5,1)' });
    },
  };

  const cards = {
    GAP: 32,
    async intro(stage, order) {
      settle(stage);
      const { GAP } = cards;
      const col = el(stage, 'position:absolute;inset:0;');
      const deck = shuffle(order).map((n, i) => {
        const c = el(col, `position:absolute;left:50%;top:14px;width:180px;height:26px;margin-left:-90px;display:flex;align-items:center;justify-content:center;border-radius:6px;font-weight:700;color:#1c1d22;background:${COLORS[i % COLORS.length]};box-shadow:0 2px 6px rgba(0,0,0,.4);transition:scale .3s,opacity .3s,outline-color .3s;outline:2px solid transparent;`);
        el(c, 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 40px;', n);
        el(c, `position:absolute;right:5px;top:6px;display:none;${PILL}background:#1c1d22;color:#ffcc4d;`, 'next');
        return c;
      });
      await Promise.all(deck.map((c, i) => {
        const dx = (i % 2 ? 1 : -1) * 55;
        const rot = (i % 2 ? 1 : -1) * 8;
        return play(stage, c, [
          { transform: 'none' },
          { transform: `translateX(${dx}px) rotate(${rot}deg)` },
          { transform: 'none' },
          { transform: `translateX(${-dx}px) rotate(${-rot}deg)` },
          { transform: 'none' },
        ], { duration: 900, delay: i * 25 });
      }));
      const byPos = [];
      await Promise.all(deck.map((c) => {
        const i = order.indexOf(c.firstChild.textContent);
        byPos[i] = c;
        return play(stage, c, [{ transform: 'none' }, { transform: `translateY(${i * GAP}px)` }], { duration: 280, delay: Math.min(i, 5) * 110, easing: 'cubic-bezier(.3,1.4,.6,1)' });
      }));
      stage.s = { col, cards: byPos, colY: 0 };
      cards.apply(stage, order, 0);
    },
    apply(stage, order, idx) {
      stage.s.cards.forEach((c, i) => {
        c.style.display = i < order.length ? '' : 'none'; // Skip removes people from the end of the column
        c.firstChild.textContent = order[i];
        c.style.opacity = i < idx ? '.35' : '1';
        c.firstChild.style.textDecoration = i < idx ? 'line-through' : 'none';
        c.style.scale = i === idx ? '1.1' : '1';
        c.style.outlineColor = i === idx ? '#eceef2' : 'transparent';
        c.style.zIndex = i === idx ? 1 : 0;
        c.lastChild.style.display = i === idx + 1 ? '' : 'none';
      });
    },
    async step(stage, order, idx) {
      settle(stage);
      cards.apply(stage, order, idx);
      const from = stage.s.colY;
      stage.s.colY = -Math.max(0, idx - 1) * cards.GAP; // keep one finished card visible above the current one
      await play(stage, stage.s.col, [{ transform: `translateY(${from}px)` }, { transform: `translateY(${stage.s.colY}px)` }], { duration: 550, easing: 'cubic-bezier(.3,1.2,.5,1)' });
    },
  };

  const wheel = {
    async intro(stage, order) {
      const seq = settle(stage);
      const NS = 'http://www.w3.org/2000/svg';
      const R = 70, C = 75;
      const slices = shuffle(order);
      const s = 360 / slices.length;
      const pt = (deg, r) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 150 150');
      svg.style.cssText = 'position:absolute;left:50%;top:6px;transform:translateX(-50%);width:110px;height:110px;';
      const g = document.createElementNS(NS, 'g');
      g.style.transformOrigin = `${C}px ${C}px`;
      const parts = slices.map((name, i) => {
        const [x1, y1] = pt(i * s, R), [x2, y2] = pt((i + 1) * s, R);
        const shape = document.createElementNS(NS, 'path');
        shape.setAttribute('d', `M${C} ${C} L${x1} ${y1} A${R} ${R} 0 ${s > 180 ? 1 : 0} 1 ${x2} ${y2} Z`);
        const color = COLORS[i % COLORS.length];
        shape.setAttribute('fill', color); // colored from the start, or SVG paints it black and the spin is invisible
        shape.setAttribute('stroke', '#1c1d22');
        shape.setAttribute('stroke-linejoin', 'round');
        shape.style.transition = 'fill .3s';
        const mid = (i + 0.5) * s;
        const [tx, ty] = pt(mid, R * 0.58);
        const text = document.createElementNS(NS, 'text');
        text.setAttribute('x', tx);
        text.setAttribute('y', ty);
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('dominant-baseline', 'middle');
        text.setAttribute('font-size', slices.length > 8 ? 8 : 10);
        text.setAttribute('font-weight', 700);
        text.setAttribute('fill', '#1c1d22');
        text.setAttribute('transform', `rotate(${mid - 90} ${tx} ${ty})`);
        const chars = [...name]; // by code point, so an emoji isn't cut in half
        text.textContent = chars.length > 9 ? chars.slice(0, 8).join('') + '…' : name;
        g.append(shape, text);
        return { name, shape, text, color };
      });
      const hub = document.createElementNS(NS, 'circle');
      hub.setAttribute('cx', C); hub.setAttribute('cy', C); hub.setAttribute('r', 8); hub.setAttribute('fill', '#eceef2');
      const pointer = document.createElementNS(NS, 'path');
      pointer.setAttribute('d', `M${C - 8} 0 L${C + 8} 0 L${C} 14 Z`);
      pointer.setAttribute('fill', '#eceef2');
      svg.append(g, hub, pointer);
      stage.append(svg);
      const caption = el(stage, 'position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:12px;color:#9aa0ad;');
      stage.s = { svg, g, parts, slices, caption, rot: wheel.stopAt(slices, order[0], 0) };
      await wheel.spin(stage, seq, play(stage, g, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${stage.s.rot}deg)` }], { duration: 2600, easing: 'cubic-bezier(.12,.7,.12,1)' }));
      wheel.apply(stage, order, 0);
      await play(stage, svg, [{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(1.06)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 300 });
    },
    // While the wheel turns, report the name under the pointer every frame ('standee:pointer' event),
    // so the big name below ticks along with the wheel instead of popping in after it stops.
    async spin(stage, seq, turning) {
      const { g, slices } = stage.s;
      const report = () => {
        const m = new DOMMatrixReadOnly(getComputedStyle(g).transform);
        const name = slices[wheelAt((Math.atan2(m.b, m.a) * 180) / Math.PI, slices.length)];
        if (name !== stage.s.shown) stage.dispatchEvent(new CustomEvent('standee:pointer', { detail: (stage.s.shown = name) }));
      };
      const loop = () => { if (stage.seq !== seq) return; report(); stage.s.raf = requestAnimationFrame(loop); };
      cancelAnimationFrame(stage.s.raf);
      loop();
      await turning;
      if (stage.seq !== seq) return; // a newer step owns the loop now
      cancelAnimationFrame(stage.s.raf);
      report();
    },
    // Smallest rotation past `after` (plus at least ~1 turn after the intro) that lands `name` under the pointer.
    stopAt(slices, name, after) {
      const s = 360 / slices.length;
      let deg = wheelStop(slices.indexOf(name), slices.length, after ? 0 : 4) + (Math.random() - 0.5) * s * 0.6; // off-center feels less mechanical
      while (after && deg < after + 300) deg += 360;
      return deg;
    },
    apply(stage, order, idx) {
      const waiting = new Set(order.slice(idx)); // greys both people who spoke and people skipped
      for (const p of stage.s.parts) {
        p.shape.setAttribute('fill', !waiting.has(p.name) ? '#3a3d47' : p.color);
        p.text.setAttribute('fill', !waiting.has(p.name) ? '#6b7080' : '#1c1d22');
      }
      nextCaption(stage.s.caption, order[idx + 1]);
    },
    async step(stage, order, idx) {
      const seq = settle(stage);
      wheel.apply(stage, order, idx);
      const from = stage.s.rot;
      stage.s.rot = wheel.stopAt(stage.s.slices, order[idx], from);
      await wheel.spin(stage, seq, play(stage, stage.s.g, [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${stage.s.rot}deg)` }], { duration: 900, easing: 'cubic-bezier(.2,.7,.2,1)' }));
    },
  };

  const dice = {
    async intro(stage, order) {
      settle(stage);
      const box = el(stage, `position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);min-width:120px;max-width:220px;padding:12px 16px;border-radius:14px;background:#eceef2;color:#1c1d22;text-align:center;font-size:20px;font-weight:800;box-shadow:0 6px 0 #9aa0ad;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`, order[0]);
      const caption = el(stage, 'position:absolute;left:0;right:0;bottom:10px;text-align:center;font-size:12px;color:#9aa0ad;');
      stage.s = { box, caption };
      await dice.tumble(stage, order, 1500);
      dice.apply(stage, order, 0);
      await Promise.all([dice.pop(stage), confetti(stage)]);
    },
    tumble(stage, order, duration) {
      const { box } = stage.s;
      stage.s.caption.textContent = '';
      stage.flick = setInterval(() => { box.textContent = order[Math.floor(Math.random() * order.length)]; }, 80);
      return play(stage, box, [
        { transform: 'translate(-50%,-50%) rotate(0) scale(1)' },
        { transform: 'translate(-50%,-90%) rotate(240deg) scale(.7)' },
        { transform: 'translate(-50%,-40%) rotate(480deg) scale(1.1)' },
        { transform: 'translate(-50%,-70%) rotate(620deg) scale(.85)' },
        { transform: 'translate(-50%,-50%) rotate(720deg) scale(1)' },
      ], { duration, easing: 'cubic-bezier(.3,.6,.4,1)' }).finally(() => clearInterval(stage.flick));
    },
    pop: (stage) => play(stage, stage.s.box, [{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.3)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 350, easing: 'cubic-bezier(.3,1.6,.5,1)' }),
    apply(stage, order, idx) {
      stage.s.box.textContent = order[idx];
      nextCaption(stage.s.caption, order[idx + 1]);
    },
    async step(stage, order, idx) {
      const seq = settle(stage);
      await dice.tumble(stage, order, 650);
      if (stage.seq !== seq) return; // a newer step already took over
      dice.apply(stage, order, idx);
      await dice.pop(stage);
    },
  };

  const W = 256; // stage width: the 280px card minus its padding
  const stop = (e) => e.getAnimations().forEach((a) => a.cancel()); // drop fill-forwards leftovers so inline styles show again
  const GLYPHS = '#$%&*+<>?@ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';

  // Typing (noise: false) or decoding (noise: true) text, timed by a do-nothing animation so that
  // click-to-skip and settle() finish it like any other animation.
  const reveal = (stage, node, text, duration, { delay = 0, noise = true } = {}) => {
    const fast = stage.skipped || stage.instant;
    const timer = node.animate([{ opacity: 1 }, { opacity: 1 }], { duration: fast ? 0 : duration, delay: fast ? 0 : delay });
    const chars = [...text];
    const frame = () => {
      const p = timer.playState === 'finished' ? 1 : Math.max(0, ((timer.currentTime ?? 0) - delay) / duration);
      const keep = Math.floor(chars.length * p);
      node.textContent = chars.map((c, i) => (i < keep || c === ' ' ? c : noise ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : '')).join('');
      if (p < 1 && timer.playState !== 'idle') requestAnimationFrame(frame);
    };
    frame();
    return timer.finished.finally(() => { node.textContent = text; });
  };

  // Styles that draw one name at a time out of a pool (lottery balls, ball drop, claw, hat, ducks). A style gives:
  //   build(stage, order)        draws everything and sets stage.s
  //   place(stage, name, state)  snaps one name to 'pool' | 'now' | 'gone' (spoke or skipped), no animation
  //   pick(stage, name, first)   a list of animation steps that draw `name` and end in its 'now' look
  //   next(stage, order, idx)    shows who is up next
  const drawStyle = (style) => {
    const apply = (stage, order, idx, holdBack) => {
      for (const [n, was] of stage.s.where) {
        const i = order.indexOf(n);
        const state = n === holdBack || i > idx ? 'pool' : i === idx ? 'now' : 'gone';
        if (was !== state) { stage.s.where.set(n, state); style.place(stage, n, state); }
      }
      style.next(stage, order, idx);
    };
    const draw = async (stage, seq, order, idx, first) => {
      apply(stage, order, idx, order[idx]); // everyone else settles first; the drawn name stays in the pool until picked
      for (const f of style.pick(stage, order[idx], first)) {
        await f();
        if (stage.seq !== seq) return; // a newer step took over
      }
      apply(stage, order, idx);
    };
    return {
      ...style, // keeps a style's own helpers reachable by its name (claw.setArm, ducks.swim)
      async intro(stage, order) {
        const seq = settle(stage);
        style.build(stage, order);
        stage.s.where = new Map(order.map((n) => [n, 'pool']));
        order.forEach((n) => style.place(stage, n, 'pool'));
        await draw(stage, seq, order, 0, true);
      },
      apply,
      async step(stage, order, idx) {
        const seq = settle(stage);
        if (stage.s.where.get(order[idx]) === 'pool') await draw(stage, seq, order, idx, false);
        else apply(stage, order, idx); // Prev: snap back
      },
    };
  };

  // Runners race across lanes; the finishing order is the speaking order.
  const race = {
    async intro(stage, order) {
      settle(stage);
      const lanes = shuffle(order); // lanes differ from the finishing order, so they give nothing away
      const laneH = Math.min(26, 142 / lanes.length);
      el(stage, 'position:absolute;right:10px;top:0;bottom:0;border-right:2px dashed #4a4d58;');
      const runners = new Map(lanes.map((n, i) => {
        const r = el(stage, `position:absolute;left:4px;top:${5 + i * laneH}px;height:${laneH - 2}px;max-width:150px;display:flex;align-items:center;gap:4px;padding:0 8px 0 2px;border-radius:999px;font-size:${Math.min(12, laneH - 5)}px;font-weight:700;color:#1c1d22;background:${COLORS[i % COLORS.length]};white-space:nowrap;outline:2px solid transparent;transition:opacity .3s,outline-color .3s;`);
        el(r, 'min-width:1.5em;border-radius:999px;text-align:center;background:#1c1d22;color:#eceef2;visibility:hidden;'); // place, shown at the finish
        el(r, 'overflow:hidden;text-overflow:ellipsis;', n);
        return [n, r];
      }));
      stage.s = { runners, fin: new Map() };
      await Promise.all(order.map((n, rank) => {
        const r = runners.get(n);
        const fin = W - 16 - r.offsetWidth;
        stage.s.fin.set(n, fin);
        let f = 0;
        const mid = [1, 2, 3].map(() => (f = Math.min(0.92, f + 0.1 + Math.random() * 0.25))); // uneven pace, so leads change
        return play(stage, r, [0, ...mid, 1].map((k) => ({ transform: `translateX(${k * fin}px)` })), { duration: 2000 + rank * 220, easing: 'linear' });
      }));
      race.apply(stage, order, 0);
    },
    apply(stage, order, idx) {
      for (const [n, r] of stage.s.runners) {
        const i = order.indexOf(n); // -1: skipped
        const badge = r.firstChild;
        badge.style.visibility = '';
        badge.textContent = i < 0 ? '–' : i + 1;
        badge.style.background = i === idx + 1 ? '#ffcc4d' : '#1c1d22'; // up next
        badge.style.color = i === idx + 1 ? '#1c1d22' : '#eceef2';
        r.style.opacity = i < idx ? '.35' : '1';
        r.style.outlineColor = i === idx ? '#eceef2' : 'transparent';
      }
    },
    async step(stage, order, idx) {
      settle(stage);
      race.apply(stage, order, idx);
      const fin = stage.s.fin.get(order[idx]);
      await play(stage, stage.s.runners.get(order[idx]), [0, -6, 0].map((y) => ({ transform: `translate(${fin}px,${y}px)` })), { duration: 350 });
    },
  };

  // A fake shell prints the order, decoding each name.
  const terminal = {
    ROW: 16,
    async intro(stage, order) {
      settle(stage);
      const col = el(stage, 'position:absolute;left:0;right:0;top:0;padding:6px 8px;font:12px/16px ui-monospace,SFMono-Regular,Menlo,monospace;color:#9aa0ad;white-space:pre;');
      const cmd = el(col, 'color:#3ddc97;');
      const log = el(col, '');
      const list = el(col, '');
      stage.s = { col, list, colY: 0 };
      await reveal(stage, cmd, '$ standee --shuffle', 600, { noise: false });
      await reveal(stage, log, `shuffling ${order.length} people… ok`, 400, { noise: false });
      terminal.apply(stage, order, 0);
      await Promise.all([...list.children].map((line, i) => reveal(stage, line.children[1], order[i], 500, { delay: i * 90 })));
    },
    apply(stage, order, idx) {
      stage.s.list.replaceChildren(...order.map((n, i) => {
        const line = document.createElement('div');
        line.style.cssText = 'overflow:hidden;text-overflow:ellipsis;' + (i === idx ? 'color:#fff;font-weight:700;background:#4f7cff33;' : i < idx ? 'color:#5c6170;' : '');
        el(line, 'display:inline;', `${i === idx ? '▶' : i < idx ? '✓' : ' '} ${String(i + 1).padStart(2)}  `);
        el(line, 'display:inline;', n);
        if (i === idx + 1) el(line, 'display:inline;color:#ffcc4d;', '  ← next');
        return line;
      }));
    },
    async step(stage, order, idx) {
      settle(stage);
      terminal.apply(stage, order, idx);
      const from = stage.s.colY;
      stage.s.colY = -Math.max(0, idx - 1) * terminal.ROW; // keep the current line on row 4, under the two header lines
      await Promise.all([
        play(stage, stage.s.col, [{ transform: `translateY(${from}px)` }, { transform: `translateY(${stage.s.colY}px)` }], { duration: 400 }),
        reveal(stage, stage.s.list.children[idx].children[1], order[idx], 350),
      ]);
    },
  };

  // Lottery drum: balls tumble, one rolls out per speaker.
  const balls = drawStyle({
    build(stage, order) {
      const inDrum = () => { const a = Math.random() * 2 * Math.PI, d = Math.sqrt(Math.random()) * 40; return [54 + Math.cos(a) * d, 58 + Math.sin(a) * d]; };
      el(stage, 'position:absolute;left:8px;top:12px;width:116px;height:116px;border-radius:50%;border:3px solid #3a3d47;background:radial-gradient(circle at 35% 30%,#2a2c33,#16171b);');
      const label = el(stage, 'position:absolute;left:132px;right:4px;top:40px;text-align:center;font-size:18px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;');
      const caption = el(stage, 'position:absolute;left:132px;right:4px;top:84px;text-align:center;font-size:12px;color:#9aa0ad;');
      const items = new Map(order.map((n, i) => {
        const b = el(stage, `position:absolute;left:0;top:0;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#1c1d22;background:${COLORS[i % COLORS.length]};box-shadow:inset -3px -3px 0 rgba(0,0,0,.18);`, ([...n][0] || '').toUpperCase());
        return [n, { b, home: inDrum() }];
      }));
      stage.s = { label, caption, items, inDrum };
    },
    place(stage, name, state) {
      const { b, home } = stage.s.items.get(name);
      stop(b);
      b.style.display = state === 'pool' ? '' : 'none';
      b.style.transform = `translate(${home[0]}px,${home[1]}px)`;
      if (state === 'now') { stop(stage.s.label); stage.s.label.textContent = name; }
    },
    next: (stage, order, idx) => nextCaption(stage.s.caption, order[idx + 1]),
    pick(stage, name, first) {
      const { items, label, inDrum } = stage.s;
      const { b, home } = items.get(name);
      const at = ([x, y], k = 1) => ({ transform: `translate(${x}px,${y}px) scale(${k})` });
      return [
        () => play(stage, label, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 }),
        () => Promise.all([...items.values()].filter((it) => it.b.style.display !== 'none').map((it) =>
          play(stage, it.b, [it.home, ...Array.from({ length: first ? 6 : 3 }, inDrum), it.home].map((p) => at(p)), { duration: first ? 1600 : 700, easing: 'linear' }))),
        () => play(stage, b, [at(home), at([118, 58]), at([180, 40], 1.6)], { duration: 600, easing: 'ease-in' }),
        () => {
          b.style.display = 'none';
          label.textContent = name;
          return play(stage, label, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.15 }, { opacity: 1, scale: 1 }], { duration: 300 });
        },
      ];
    },
  });

  // A ball bounces down through pegs into the next speaker's slot.
  const pegs = drawStyle({
    build(stage, order) {
      const slots = shuffle(order);
      const w = W / slots.length, vertical = w < 56;
      const label = el(stage, 'position:absolute;left:0;right:0;top:2px;padding:0 8px;text-align:center;font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;');
      for (let row = 0; row < 4; row++) {
        for (let x = (row % 2 ? 18 : 6); x < W; x += 24) el(stage, `position:absolute;left:${x - 2}px;top:${30 + row * 14}px;width:4px;height:4px;border-radius:50%;background:#4a4d58;`);
      }
      const items = new Map(slots.map((n, i) => {
        const slot = el(stage, `position:absolute;left:${i * w}px;width:${w}px;top:86px;bottom:0;padding-top:16px;display:flex;justify-content:center;border-left:${i ? '1px solid #3a3d47' : '0'};border-top:3px solid transparent;font-size:10px;font-weight:700;color:#9aa0ad;transition:opacity .3s,color .3s,background .3s;`);
        el(slot, `white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${vertical ? 'max-height:44px;writing-mode:vertical-rl;rotate:180deg;' : `max-width:${w - 6}px;`}`, n);
        const ball = el(stage, 'position:absolute;left:0;top:0;width:12px;height:12px;border-radius:50%;background:#eceef2;box-shadow:inset -2px -2px 0 #9aa0ad;');
        return [n, { slot, ball, x: i * w + w / 2 }];
      }));
      stage.s = { label, items };
    },
    place(stage, name, state) {
      const { slot, ball, x } = stage.s.items.get(name);
      stop(ball);
      ball.style.display = state === 'now' ? '' : 'none';
      ball.style.transform = `translate(${x - 6}px,89px)`;
      slot.style.opacity = state === 'gone' ? '.35' : '1';
      slot.style.color = state === 'now' ? '#eceef2' : '#9aa0ad';
      slot.style.background = state === 'now' ? '#4f7cff33' : 'transparent';
      if (state === 'now') { stop(stage.s.label); stage.s.label.textContent = name; }
    },
    next(stage, order, idx) {
      for (const [n, it] of stage.s.items) it.slot.style.borderTopColor = n === order[idx + 1] ? '#ffcc4d' : 'transparent';
    },
    pick(stage, name, first) {
      const { label, items } = stage.s;
      const { ball, x } = items.get(name);
      return [
        () => play(stage, label, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 }),
        () => {
          ball.style.display = '';
          const pts = [[W / 2, 16]];
          for (let k = 1; k <= 4; k++) pts.push([W / 2 + ((x - W / 2) * k) / 5 + (Math.random() - 0.5) * 24 * (1 - k / 5), 24 + k * 14]);
          pts.push([x, 89]);
          // each leg falls with gravity (ease-in) from one peg row to the next
          return play(stage, ball, pts.map(([px, py]) => ({ transform: `translate(${px - 6}px,${py}px)`, easing: 'cubic-bezier(.5,0,1,.6)' })), { duration: first ? 1800 : 1000, easing: 'linear' });
        },
        () => {
          label.textContent = name;
          return play(stage, label, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1.1 }, { opacity: 1, scale: 1 }], { duration: 300 });
        },
      ];
    },
  });

  // A claw grabs a name capsule out of the pile (and fumbles the first try).
  const claw = drawStyle({
    build(stage, order) {
      const pile = shuffle(order);
      const items = new Map(pile.map((n, i) => {
        const row = Math.floor(i / 4), inRow = Math.min(4, pile.length - row * 4), cell = (W - 8) / inRow;
        const home = [4 + (i % 4) * cell + (cell - 64) / 2 + (Math.random() - 0.5) * 8, 124 - row * 18, (Math.random() - 0.5) * 24];
        const t = el(stage, `position:absolute;left:0;top:0;width:64px;height:20px;padding:0 6px;border-radius:10px;font-size:10px;font-weight:800;line-height:20px;text-align:center;color:#1c1d22;background:${COLORS[i % COLORS.length]};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;outline:2px solid transparent;outline-offset:1px;`, n);
        return [n, { t, home }];
      }));
      el(stage, 'position:absolute;left:0;right:0;top:0;height:4px;background:#3a3d47;'); // rail
      const arm = el(stage, 'position:absolute;left:0;top:0;width:30px;z-index:3;');
      el(arm, 'position:absolute;left:14px;top:0;bottom:8px;width:2px;background:#9aa0ad;');
      el(arm, 'position:absolute;left:0;bottom:0;width:30px;height:12px;border:3px solid #b8bcc8;border-top:0;border-radius:0 0 10px 10px;');
      stage.s = { items, arm };
      claw.setArm(stage, W / 2, 22);
    },
    HOLD: `translate(${W / 2 - 32}px,22px) scale(1.4)`,
    armAt: (x, len) => ({ transform: `translateX(${x - 15}px)`, height: `${len}px` }),
    tokenAt: ([x, y, r]) => ({ transform: `translate(${x}px,${y}px) rotate(${r}deg)` }),
    setArm(stage, x, len) {
      stop(stage.s.arm);
      Object.assign(stage.s.arm.style, claw.armAt(x, len));
      stage.s.armPos = [x, len];
    },
    place(stage, name, state) {
      const { t, home } = stage.s.items.get(name);
      stop(t);
      t.style.display = state === 'gone' ? 'none' : '';
      t.style.zIndex = state === 'now' ? 2 : '';
      t.style.transform = state === 'now' ? claw.HOLD : claw.tokenAt(home).transform;
      if (state === 'now') claw.setArm(stage, W / 2, 22);
    },
    next(stage, order, idx) {
      for (const [n, { t }] of stage.s.items) t.style.outlineColor = n === order[idx + 1] ? '#ffcc4d' : 'transparent';
    },
    pick(stage, name, first) {
      const s = stage.s;
      const { t, home } = s.items.get(name);
      const cx = home[0] + 32, hy = home[1];
      const moveArm = (x, len, duration) => {
        const from = s.armPos;
        s.armPos = [x, len];
        return play(stage, s.arm, [claw.armAt(...from), claw.armAt(x, len)], { duration });
      };
      const up = (y) => ({ transform: `translate(${home[0]}px,${y}px) rotate(0deg)` });
      const lift = (y, duration) => { t.style.zIndex = 2; return Promise.all([moveArm(cx, y, duration), play(stage, t, [claw.tokenAt(home), up(y)], { duration })]); };
      return [
        () => moveArm(s.armPos[0], 10, 200),
        () => moveArm(cx, 10, first ? 900 : 500),
        () => moveArm(cx, hy + 4, 400),
        ...(first ? [ // the classic: it lifts, the prize slips out, it tries again
          () => lift(hy - 26, 450),
          () => play(stage, t, [up(hy - 26), { ...claw.tokenAt(home), offset: 0.7 }, { transform: `translate(${home[0]}px,${hy - 5}px) rotate(${home[2]}deg)` }, claw.tokenAt(home)], { duration: 450, easing: 'ease-in' }),
          () => moveArm(cx, hy + 4, 350),
        ] : []),
        () => lift(22, 600),
        () => Promise.all([moveArm(W / 2, 22, 500), play(stage, t, [up(22), { transform: claw.HOLD }], { duration: 500 })]),
      ];
    },
  });

  // Slips come out of an upside-down top hat and unfold.
  const hat = drawStyle({
    build(stage) {
      const card = el(stage, 'position:absolute;left:50%;top:8px;translate:-50% 0;max-width:220px;padding:6px 14px;border-radius:4px;background:#eceef2;color:#1c1d22;font-size:18px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 3px 8px rgba(0,0,0,.4);visibility:hidden;');
      const slip = el(stage, 'position:absolute;left:68px;top:80px;width:24px;height:12px;border-radius:2px;background:#eceef2;visibility:hidden;');
      const body = el(stage, 'position:absolute;left:20px;top:70px;width:120px;height:72px;transform-origin:50% 0;');
      el(body, 'position:absolute;left:0;top:0;width:120px;height:10px;border-radius:5px;background:#3a3d47;'); // brim
      const crown = el(body, 'position:absolute;left:22px;top:10px;width:76px;height:62px;border-radius:0 0 8px 8px;background:#2a2c33;');
      const count = el(crown, 'margin-top:6px;padding:2px 0;text-align:center;font-size:10px;font-weight:800;color:#1c1d22;background:#b07cff;');
      const caption = el(stage, 'position:absolute;left:150px;right:4px;top:96px;text-align:center;font-size:12px;color:#9aa0ad;');
      stage.s = { card, slip, body, count, caption };
    },
    place(stage, name, state) {
      if (state !== 'now') return;
      const { card } = stage.s;
      stop(card);
      card.textContent = name;
      card.style.visibility = '';
    },
    next(stage, order, idx) {
      nextCaption(stage.s.caption, order[idx + 1]);
      stage.s.count.textContent = `${order.length - idx - 1} left`;
    },
    pick(stage, name, first) {
      const { card, slip, body } = stage.s;
      return [
        () => play(stage, card, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px) rotate(-8deg)' }], { duration: 200 }),
        () => play(stage, body, [0, -6, 6, -4, 4, ...(first ? [-6, 6, -3, 3] : []), 0].map((r) => ({ rotate: `${r}deg` })), { duration: first ? 1300 : 600 }),
        () => {
          slip.style.visibility = '';
          return play(stage, slip, [{ transform: 'none' }, { transform: 'translate(24px,-80px) rotate(200deg)', offset: 0.6 }, { transform: 'translate(48px,-60px) rotate(360deg)' }], { duration: 550, easing: 'ease-out' });
        },
        () => {
          slip.style.visibility = 'hidden';
          card.textContent = name;
          card.style.visibility = '';
          return play(stage, card, [{ opacity: 1, transform: 'scale(.2,.1)' }, { opacity: 1, transform: 'scale(1,.1)', offset: 0.4 }, { opacity: 1, transform: 'none' }], { duration: 350 });
        },
      ];
    },
  });

  // Rubber ducks float around a water channel; one is lifted and turned over to read the name on its bottom.
  const DUCK = '<svg viewBox="0 0 40 32" width="30" height="24" style="display:block"><ellipse cx="17" cy="21" rx="15" ry="9" fill="#ffcc4d"/><path d="M3 18q-3-9 6-7z" fill="#ffcc4d"/><circle cx="27" cy="11" r="8" fill="#ffcc4d"/><path d="M33 10l7 2-7 3z" fill="#ff9f43"/><circle cx="29" cy="9" r="1.6" fill="#1c1d22"/></svg>';
  const TRACK = { cx: 128, cy: 62, a: 78, r: 36 }; // a stadium: straights 2a long, ends of radius r
  // Point on the channel's center line at fraction p of a lap, clockwise from the top-left, with heading (1 right, -1 left).
  const trackAt = (p) => {
    const { cx, cy, a, r } = TRACK, arc = Math.PI * r;
    let d = (((p % 1) + 1) % 1) * (4 * a + 2 * arc);
    if (d < 2 * a) return [cx - a + d, cy - r, 1];
    if ((d -= 2 * a) < arc) return [cx + a + r * Math.sin(d / r), cy - r * Math.cos(d / r), Math.cos(d / r) > 0 ? 1 : -1];
    if ((d -= arc) < 2 * a) return [cx + a - d, cy + r, -1];
    d -= 2 * a;
    return [cx - a - r * Math.sin(d / r), cy + r * Math.cos(d / r), Math.cos(d / r) > 0 ? -1 : 1];
  };
  const ducks = drawStyle({
    HELD: `translate(${TRACK.cx}px,${TRACK.cy}px) scale(2)`,
    build(stage, order) {
      el(stage, 'position:absolute;left:1px;top:13px;width:254px;height:98px;border-radius:49px;border:26px solid #2563c9;box-shadow:inset 0 0 0 2px #1b4a99,0 0 0 2px #1b4a99;');
      const caption = el(stage, 'position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:12px;color:#9aa0ad;');
      const items = new Map(shuffle(order).map((n, i, all) => {
        const d = el(stage, 'position:absolute;left:0;top:0;width:0;height:0;'); // a point: children center on it, so scale() grows around it
        const top = el(d, 'position:absolute;translate:-50% -60%;');
        top.innerHTML = DUCK; // constant markup, no user text
        const bottom = el(d, 'position:absolute;translate:-50% -50%;max-width:72px;padding:3px 9px;border-radius:50%;background:#ffcc4d;color:#1c1d22;font-size:9px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;', n);
        return [n, { d, top, bottom, off: i / all.length }];
      }));
      stage.s = { caption, items, phase: 0, swimming: false };
    },
    swimTo(it, p, bob = 0) {
      it.pos = trackAt(p);
      it.d.style.transform = `translate(${it.pos[0]}px,${it.pos[1] + bob}px)`;
      it.top.style.scale = it.pos[2] < 0 ? '-1 1' : '';
    },
    // Swims every pooled duck each frame. Stops a minute after the stage leaves the page (standup ended);
    // next() restarts it if the panel was minimized that long.
    swim(stage) {
      const s = stage.s;
      let last = performance.now(), seen = last;
      s.swimming = true;
      const frame = (t) => {
        if (stage.isConnected) seen = t;
        else if (t - seen > 60000) { s.swimming = false; return; }
        s.phase += (t - last) / 14000;
        last = t;
        for (const [n, it] of s.items) if (s.where.get(n) === 'pool' && n !== s.lifting) ducks.swimTo(it, s.phase + it.off, Math.sin(t / 250 + it.off * 20) * 1.5);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    place(stage, name, state) {
      const s = stage.s, it = s.items.get(name);
      stop(it.d);
      if (s.lifting === name) s.lifting = null;
      it.d.style.display = state === 'gone' ? 'none' : '';
      it.d.style.zIndex = state === 'now' ? 1 : '';
      it.top.style.display = state === 'now' ? 'none' : '';
      it.bottom.style.display = state === 'now' ? '' : 'none';
      if (state === 'now') it.d.style.transform = ducks.HELD;
      else ducks.swimTo(it, s.phase + it.off);
    },
    next(stage, order, idx) {
      nextCaption(stage.s.caption, order[idx + 1]);
      if (!stage.s.swimming && !stage.instant) ducks.swim(stage);
    },
    pick(stage, name, first) {
      const s = stage.s, it = s.items.get(name);
      const c = [TRACK.cx, TRACK.cy];
      const at = ([x, y], k = 1, ky = k) => ({ transform: `translate(${x}px,${y}px) scale(${k},${ky})` });
      return [
        () => play(stage, s.caption, [{ opacity: 1 }, { opacity: 1 }], { duration: first ? 1500 : 300 }), // watch them swim a moment
        () => {
          s.lifting = name;
          it.d.style.zIndex = 1;
          const p = it.pos;
          return play(stage, it.d, [at(p), at([(p[0] + c[0]) / 2, Math.min(p[1], c[1]) - 24], 1.5), at(c, 2)], { duration: 650 });
        },
        () => play(stage, it.d, [at(c, 2), at(c, 2, 0)], { duration: 160, easing: 'ease-in' }), // turn it over…
        () => {
          it.top.style.display = 'none';
          it.bottom.style.display = '';
          return play(stage, it.d, [at(c, 2, 0), at(c, 2)], { duration: 200, easing: 'ease-out' }); // …to read the bottom
        },
      ];
    },
  });

  // Bursts from the center of `container` (which must be position:relative) and cleans up after itself.
  function confetti(container, count = 40) {
    const bits = Array.from({ length: count }, (_, i) => {
      const b = el(container, `position:absolute;left:50%;top:45%;width:7px;height:11px;border-radius:2px;pointer-events:none;z-index:2;background:${COLORS[i % COLORS.length]};`);
      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 90;
      const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist * 0.7 - 40;
      const spin = (Math.random() - 0.5) * 1080;
      return b.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${x}px,${y}px) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x * 1.2}px,${y + 140}px) rotate(${spin}deg)`, opacity: 0 },
      ], { duration: container.skipped || container.instant ? 0 : 1300 + Math.random() * 500, easing: 'cubic-bezier(.2,.8,.4,1)' }).finished.finally(() => b.remove());
    });
    return Promise.all(bits).catch(() => {});
  }

  globalThis.StandeeAnims = { slot, cards, wheel, dice, race, balls, pegs, claw, hat, terminal, ducks, confetti };
})();

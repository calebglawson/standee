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

  globalThis.StandeeAnims = { slot, cards, wheel, dice, confetti };
})();

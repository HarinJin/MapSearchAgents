/**
 * Eye rig prototype (direction test, not the final component).
 *
 * The character's whole expression lives in two big pill eyes:
 * - where they sit on the face (look direction) gives the pseudo-3D turn,
 *   with foreshortening as they slide toward the edge of the body,
 * - their squash gives blink / pleased / tired,
 * - the flat body only follows a little (parallax shift + tilt).
 * No mouth, no blush, no extra marks.
 *
 * Face geometry is in % of the character box, so the rig scales with size.
 */
(function () {
  const STATES = {
    idle:     { look: [0, 0],        squash: 1,    tilt: 0,  dim: 1,    scan: false, float: 1 },
    think:    { look: [-0.45, -0.75], squash: 1,   tilt: -3, dim: 1,    scan: false, float: 0.6 },
    work:     { look: [0, 0.1],      squash: 1,    tilt: 0,  dim: 1,    scan: true,  float: 0.4 },
    pleased:  { look: [0, -0.25],    squash: 0.5,  tilt: 0,  dim: 1,    scan: false, float: 1.6 },
    sheepish: { look: [0.3, 0.55],   squash: 0.78, tilt: 6,  dim: 1,    scan: false, float: 0.3 },
    skipped:  { look: [0, 0.3],      squash: 0.9,  tilt: 0,  dim: 0.35, scan: false, float: 0 },
  };

  function el(tag, attrs, parent) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  let filterSeq = 0;

  window.createEyeRig = function (host, opts) {
    const face = Object.assign({ cx: 50, cy: 50, rx: 19, ry: 11 }, opts.face);
    // 하린: twice the area of the anchor-sized eye (5.2 x 8.2) -> each side x sqrt(2); slightly tall oval
    const eye = Object.assign({ w: 7.35, h: 11.6, gap: 23 }, opts.eye);

    host.classList.add('eye-rig');
    host.style.position = host.style.position || 'relative';
    const stage = document.createElement('div');
    stage.style.cssText = 'position:absolute;inset:0;transform-origin:50% 85%;will-change:transform';
    const shadow = document.createElement('div');
    shadow.style.cssText = 'position:absolute;left:22%;right:22%;bottom:4%;height:7%;border-radius:50%;background:rgba(0,0,0,.14);filter:blur(2px)';
    const body = document.createElement('img');
    body.src = opts.body; body.alt = ''; body.draggable = false;
    body.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;user-select:none';
    const svg = el('svg', { viewBox: '0 0 100 100', style: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible' });
    const fid = 'rough' + (++filterSeq);
    const defs = el('defs', {}, svg);
    const filter = el('filter', { id: fid, x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.9', numOctaves: '2', seed: String(filterSeq * 7), result: 'n' }, filter);
    el('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: '0.9' }, filter);
    const eyes = [0, 1].map(() => el('rect', { rx: eye.w / 2, ry: eye.w / 2, fill: '#141414', filter: `url(#${fid})` }, svg));
    host.append(shadow, stage);
    stage.append(body, svg);

    const cur = { lx: 0, ly: 0, squash: 1, tilt: 0, dim: 1, blink: 1 };
    let target = { ...STATES.idle };
    let follow = null;          // {x,y} in page coords, overrides look
    let t0 = performance.now();
    let nextBlink = t0 + 1500 + Math.random() * 2500;
    let blinkUntil = 0;
    let alive = true;

    function lookFromPoint() {
      const r = host.getBoundingClientRect();
      const dx = (follow.x - (r.left + r.width / 2)) / (r.width * 1.6);
      const dy = (follow.y - (r.top + r.height / 2)) / (r.height * 1.6);
      const clamp = v => Math.max(-1, Math.min(1, v));
      return [clamp(dx), clamp(dy)];
    }

    function frame(now) {
      if (!alive) return;
      const t = (now - t0) / 1000;
      let [tx, ty] = follow ? lookFromPoint() : target.look;
      if (target.scan && !follow) tx = Math.sin(t * 3.2) * 0.85;
      // keep the look inside a round range so diagonal looks don't reach the face-box corners
      const reach = Math.hypot(tx, ty);
      if (reach > 1) { tx /= reach; ty /= reach; }
      const k = 0.14;
      cur.lx += (tx - cur.lx) * k;
      cur.ly += (ty - cur.ly) * k;
      cur.squash += (target.squash - cur.squash) * 0.18;
      cur.tilt += (target.tilt - cur.tilt) * 0.1;
      cur.dim += (target.dim - cur.dim) * 0.1;

      if (now > nextBlink && target.dim === 1) { blinkUntil = now + 130; nextBlink = now + 2200 + Math.random() * 3200; }
      const blink = now < blinkUntil ? 0.08 : 1;

      // pseudo-3D: eyes slide over the face and foreshorten toward the edge
      const ax = Math.abs(cur.lx), ay = Math.abs(cur.ly);
      const fx = 1 - 0.38 * ax * ax;           // horizontal foreshortening
      const fy = 1 - 0.22 * ay * ay;           // vertical foreshortening
      const cx = face.cx + cur.lx * face.rx;
      const cy = face.cy + cur.ly * face.ry;
      const gap = eye.gap * (1 - 0.3 * ax);
      const w = eye.w * fx, h = eye.h * fy * cur.squash * blink;
      eyes.forEach((e, i) => {
        const side = i === 0 ? -1 : 1;
        // the eye on the far side of the turn shrinks a little more
        const far = (side === Math.sign(cur.lx)) ? 1 - 0.12 * ax : 1;
        const ew = w * far, eh = h * far;
        e.setAttribute('x', (cx + side * gap / 2 - ew / 2).toFixed(2));
        e.setAttribute('y', (cy - eh / 2 - (1 - cur.squash) * 2).toFixed(2));
        e.setAttribute('width', ew.toFixed(2));
        e.setAttribute('height', Math.max(0.8, eh).toFixed(2));
        e.setAttribute('rx', Math.min(ew, eh) / 2);
        e.setAttribute('ry', Math.min(ew, eh) / 2);
      });

      // body follows only a little: parallax shift + tilt + gentle float
      const bob = Math.sin(t * 2.1) * 1.2 * target.float;
      stage.style.transform = `translate(${(-cur.lx * 1.5).toFixed(2)}%, ${bob.toFixed(2)}%) rotate(${(cur.tilt + cur.lx * 3).toFixed(2)}deg) scale(${(1 + (1 - cur.squash) * 0.04).toFixed(3)}, ${(1 - (1 - cur.squash) * 0.03).toFixed(3)})`;
      shadow.style.transform = `translateX(${(cur.lx * 4).toFixed(1)}%) scaleX(${(1 - bob / 30).toFixed(3)})`;
      host.style.opacity = cur.dim.toFixed(3);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    return {
      set(name) { target = { ...STATES[name] }; follow = null; if (name === 'pleased') { blinkUntil = 0; } },
      look(lx, ly) { target = { ...target, look: [lx, ly], scan: false }; follow = null; },
      follow(point) { follow = point; },
      unfollow() { follow = null; },
      destroy() { alive = false; shadow.remove(); stage.remove(); host.style.opacity = ''; },
      states: Object.keys(STATES),
    };
  };
})();

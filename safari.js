/* Ivory Horizons: homepage and safari-page behaviour. Needs planet.js where a .world section exists. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
  const P = (n) => `assets/images/safari/pano-${n}.webp`;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  /* Each place: how its landscape looks and moves */
  const PLACES = {
    samburu: { sky: '#cf9166', horizon: .47, pan: .02, dust: [1.0, .96, .66, .36], birds: ['#3a1a0c', 7] },
    mara: { sky: '#8fafdd', horizon: .48, pan: .1, water: [.6, .93, .55], dust: [.35, .95, .85, .66], birds: ['#2d2118', 9] },
    amboseli: { sky: '#74b1ec', horizon: .45, pan: .06, water: [.66, .96, .6], birds: ['#fdfbf7', 9] },
    'ol-pejeta': { sky: '#b192b4', horizon: .47, pan: -.1, dust: [.55, .93, .7, .62], birds: ['#2d1c22', 5] },
    nakuru: { sky: '#c3c8d6', horizon: .43, pan: 0, water: [.49, 1.04, .9], birds: ['#e8637a', 14] },
    diani: { sky: '#5a9ac6', horizon: .485, pan: .18, water: [.5, .86, 1.3], birds: ['#fdfbf7', 6] },
    cappadocia: { sky: '#b98aa2', horizon: .5, pan: .1, dust: [.5, .98, .74, .5], sway: 1 }
  };
  const HERO = [
    ['samburu', 'Samburu', 'Dusty plains, rugged hills and giraffes against the sunset.', 'Nairobi, Samburu, Masai Mara', '6 nights', 'safari-samburu.html'],
    ['mara', 'Masai Mara', 'Endless grass, big cats and the wildebeest at the Mara River.', 'Nairobi, Masai Mara', '4 nights', 'safari-mara-wonders.html'],
    ['amboseli', 'Amboseli', 'Elephants on the marsh with Kilimanjaro standing behind them.', 'Nairobi, Amboseli, Masai Mara', '6 nights', 'safari-amboseli.html'],
    ['ol-pejeta', 'Ol Pejeta', 'A high, dry plateau where rhinos graze below Mount Kenya.', 'Nairobi, Ol Pejeta, Masai Mara', '6 nights', 'safari-ol-pejeta.html'],
    ['nakuru', 'Nakuru', 'A shallow lake that turns pink when the flamingos come in.', 'Five stops across Kenya', '8 nights', 'safari-nakuru.html'],
    ['diani', 'Diani', 'White sand and warm water, after three nights in the Mara.', 'Nairobi, Masai Mara, Diani', '7 nights', 'safari-diani.html'],
    ['cappadocia', 'Cappadocia', 'Sandy valleys, fairy chimneys and balloons at sunset.', 'Turkey', '6 to 10 days', 'destination.html?dest=Turkey']
  ];

  /* ---------- Birds: a small flock circling the planet, passing in front and behind ---------- */
  function flock(canvas, world) {
    const c = canvas.getContext('2d');
    let birds = [], colour = '#000', n = -1;
    return {
      set(place) {
        const spec = PLACES[place].birds || ['#000', 0]; colour = spec[0]; n = spec[1];
        birds = Array.from({ length: n }, (_, i) => ({ a: -2.6 + i * .1 + (i % 3) * .05, d: 1.62 + (i * 37 % 10) * .028, f: i * 1.7, s: .75 + (i * 53 % 10) * .05 }));
      },
      draw(time, open) {
        const dpr = Math.min(devicePixelRatio || 1, 1.5), w = canvas.clientWidth * dpr | 0, h = canvas.clientHeight * dpr | 0;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        c.clearRect(0, 0, w, h);
        const portrait = w < h, cx = w * (portrait ? .5 : .6), R = portrait ? w * .29 : h * .28, cy = h * (.5 - (portrait ? .13 : .04));
        c.fillStyle = colour;
        birds.forEach((b) => {
          const ang = b.a + time * .085, flap = Math.sin(time * 6.5 + b.f) * (Math.sin(time * .7 + b.f) > -.5 ? 1 : .15);
          const px = cx + Math.cos(ang) * R * b.d, py = cy + Math.sin(ang) * R * b.d;
          const fx = (((b.a + 2.6) * 2.2 + time * .035) % 1.3 - .15) * w, fy = h * (.24 + (b.d - 1.62) * .45) + Math.sin(time + b.f) * 5 * dpr;
          const e = open * open * (3 - 2 * open), x = px + (fx - px) * e, y = py + (fy - py) * e;
          const size = R * .07 * b.s * (1 + e * .5), rot = (ang + Math.PI / 2) * (1 - e);
          c.save(); c.translate(x, y); c.rotate(rot); if (Math.cos(rot) < 0) c.scale(1, -1);
          c.beginPath();
          const tip = -size * (.12 + .42 * flap), arch = -size * (.42 + .18 * flap);
          c.moveTo(-size, tip); c.quadraticCurveTo(-size * .42, arch, 0, 0);
          c.quadraticCurveTo(size * .42, arch, size, tip); c.quadraticCurveTo(size * .4, arch + size * .3, 0, size * .2); c.quadraticCurveTo(-size * .4, arch + size * .3, -size, tip); c.fill(); c.restore();
        });
      }
    };
  }

  /* ---------- Planet hero ---------- */
  const world = $('.world');
  if (world) {
    const stage = $('.world-stage', world), canvas = $('.world-canvas', world), birdCanvas = $('.world-birds', world);
    const list = world.dataset.place ? [[world.dataset.place]] : HERO;
    const scenes = list.map(([id]) => ({ ...PLACES[id], pano: P(id), sky: rgb(PLACES[id].sky) }));
    const thumbs = $$('.world-thumb', world), autoBtn = $('.world-auto', world);
    let at = 0, planet = null, auto = !reduced && list.length > 1, visible = true, timer, settled = false;
    try { planet = new IvoryPlanet(canvas, scenes); } catch (err) { console.info('Planet hero fell back to stills:', err.message); }

    const birds = flock(birdCanvas, world); birds.set(list[0][0]);
    const poster = $('.world-poster', world);

    const show = (i, byUser) => {
      i = (i + list.length) % list.length;
      if (byUser) setAuto(false);
      if (i === at) return;
      at = i; const [id, name, line, where, nights, href] = list[i];
      mark(i); clearTimeout(timer);
      const swap = () => { if (at !== i) return; world.classList.add('is-swapping'); setTimeout(() => {
        if (at !== i) return;
        const title = $('.world-name', world); title.textContent = name; title.toggleAttribute('data-long', name.length > 8);
        $('.world-line', world).textContent = line; $('[data-where]', world).textContent = where; $('[data-nights]', world).textContent = nights;
        $('.see', world).href = href; $('.see', world).setAttribute('aria-label', 'See the trip: ' + name);
        world.style.setProperty('--sky', PLACES[id].sky); birds.set(id); world.classList.remove('is-swapping');
        if (!planet || !planet.live) { poster.srcset = `assets/images/safari/planet-${id}.webp 480w, assets/images/safari/planet-${id}-960.webp 960w`; poster.src = `assets/images/safari/planet-${id}.webp`; }
        queue();
      }, reduced ? 0 : 330); };
      if (!planet) return swap();
      // on a slow connection the words wait for their landscape, so the two always match
      planet.load(i).then(() => { swap(); planet.go(i); planet.load((i + 1) % list.length).catch(() => {}); }, () => {
        if (at !== i) return;
        if (planet.live) { at = planet.next >= 0 ? planet.next : planet.index; mark(at); queue(); } else swap();
      });
    };
    const mark = (i) => {
      thumbs.forEach((t, n) => t.setAttribute('aria-pressed', String(n === i)));
      const active = thumbs[i], rail = active && active.parentElement;
      if (!rail || rail.scrollWidth <= rail.clientWidth) return;
      const a = active.getBoundingClientRect(), b = rail.getBoundingClientRect();
      rail.scrollTo({ left: rail.scrollLeft + a.left - b.left - (b.width - a.width) / 2, behavior: reduced ? 'auto' : 'smooth' });
    };
    const queue = () => { clearTimeout(timer); if (auto && visible && settled) timer = setTimeout(() => (document.hidden || document.querySelector('dialog[open]')) ? queue() : show(at + 1), 7500); };
    const setAuto = (on) => {
      auto = on; if (autoBtn) { autoBtn.setAttribute('aria-label', on ? 'Pause the slideshow' : 'Play the slideshow'); autoBtn.classList.toggle('is-paused', !on);
        $('path', autoBtn).setAttribute('d', on ? 'M9 6v12M15 6v12' : 'M8 5l11 7-11 7z'); }
      queue();
    };
    if (autoBtn) { if (reduced) autoBtn.remove(); else autoBtn.addEventListener('click', () => setAuto(!auto)); }
    thumbs.forEach((t, i) => t.addEventListener('click', () => show(i, true)));
    $$('[data-step]', world).forEach((b) => b.addEventListener('click', () => show(at + Number(b.dataset.step), true)));

    let open = 0;
    const measure = () => {
      const span = world.offsetHeight - innerHeight;
      open = span > 40 ? clamp((scrollY - world.offsetTop) / (span * .82)) : 0;
      if (planet) planet.progress = open;
      world.classList.toggle('is-open', open > .42);
      stage.style.setProperty('--open', clamp((open - .35) / .4));
    };
    addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure); measure();

    if (planet) {
      planet.load(0).then(() => { settled = true; planet.draw(); poster.style.visibility = 'hidden'; if (visible) planet.start(); if (list.length > 1) planet.load(1).catch(() => {}); queue(); }).catch(() => { settled = true; queue(); });
      // tilt with the pointer, drag to spin
      if (matchMedia('(hover: hover)').matches) stage.addEventListener('pointermove', (e) => {
        planet.aim = [(e.clientX / innerWidth - .5) * 26 * (1 - open), -(e.clientY / innerHeight - .5) * 20 * (1 - open)];
      });
      let px = null;
      canvas.addEventListener('pointerdown', (e) => { px = e.clientX; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', (e) => { if (px === null) return; const d = e.clientX - px; px = e.clientX; planet.rot -= d * .0011; planet.spin = -d * .03; });
      ['pointerup', 'pointercancel'].forEach((ev) => canvas.addEventListener(ev, () => { px = null; }));
    } else { settled = true; queue(); }

    let birdRaf; const tick = (now) => { birds.draw(now / 1000, open); birdRaf = requestAnimationFrame(tick); };
    if (!reduced) birdRaf = requestAnimationFrame(tick);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting; cancelAnimationFrame(birdRaf);
      if (visible) { if (planet && planet.live) planet.start(); if (!reduced) birdRaf = requestAnimationFrame(tick); queue(); } else { if (planet) planet.stop(); clearTimeout(timer); }
    }).observe(world);
  }

  /* ---------- Scroll-driven: statement words and the card stack ---------- */
  const words = $$('.statement .w'), cards = $$('.stack > li');
  if ((words.length || cards.length) && !reduced) {
    let busy = false;
    const run = () => {
      busy = false;
      if (words.length) {
        const r = words[0].closest('p').getBoundingClientRect(), k = clamp((innerHeight * .88 - r.top) / (r.height + innerHeight * .3));
        words.forEach((w, i) => w.classList.toggle('on', i / words.length < k));
      }
      cards.forEach((li, i) => {
        const nx = cards[i + 1]; if (!nx) return;
        const a = li.getBoundingClientRect(), gap = nx.getBoundingClientRect().top - a.top;
        li.firstElementChild.style.setProperty('--s', (1 - .06 * clamp(1 - gap / a.height)).toFixed(4));
      });
    };
    addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(run); } }, { passive: true }); run();
  } else words.forEach((w) => w.classList.add('on'));

  /* ---------- Months ---------- */
  const year = $('.year');
  if (year) {
    const MONTHS = [
      ['amboseli', 'Amboseli', 'Dry, clear mornings give you a good chance of seeing Kilimanjaro without cloud.', 'safari-amboseli.html'],
      ['samburu', 'Samburu', 'Hot and dry, so wildlife stays close to the Ewaso Nyiro River.', 'safari-samburu.html'],
      ['mara', 'Masai Mara', 'Good for big cats, with fewer vehicles around before the long rains.', 'safari-mara-wonders.html'],
      ['ol-pejeta', 'Ol Pejeta', 'The rains bring green grass and a quieter conservancy.', 'safari-ol-pejeta.html'],
      ['cappadocia', 'Cappadocia', 'Mild spring days in Turkey, and balloons over the valleys at first light.', 'destination.html?dest=Turkey'],
      ['ol-pejeta', 'Ol Pejeta', 'Cool, dry days begin and the rhinos are easier to spot in short grass.', 'safari-ol-pejeta.html'],
      ['mara', 'Masai Mara', 'The wildebeest herds usually start to arrive from the Serengeti.', 'safari-mara-wonders.html'],
      ['mara', 'Masai Mara', 'River crossing season. Stay longer for a better chance of seeing one.', 'safari-mara-deep-dive.html'],
      ['samburu', 'Samburu', 'Late in the dry season, elephants gather along the river.', 'safari-samburu.html'],
      ['cappadocia', 'Cappadocia', 'Warm light, cooler days and long sunsets over the fairy chimneys.', 'destination.html?dest=Turkey'],
      ['nakuru', 'Lake Nakuru', 'Short rains freshen the hills and migrant birds arrive on the lakes.', 'safari-nakuru.html'],
      ['diani', 'Diani', 'Warm, sunny days by the ocean after your safari.', 'safari-diani.html']
    ];
    const btns = $$('.year-bar button', year), imgs = $$('.year-img', year); let layer = 0;
    const set = (m, first) => {
      const [id, name, text, href] = MONTHS[m];
      btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === m)));
      $('.year-bar', year).style.setProperty('--m', m);
      $('h3', year).textContent = name; $('.year p', year.parentElement).textContent = text; $('.go', year).href = href;
      if (first) return;
      const src = P(id); if (imgs[layer].getAttribute('src') === src) return;
      const nxt = imgs[layer ^= 1]; nxt.sizes = imgs[layer ^ 1].sizes; nxt.srcset = `${src.replace('.webp', '-1024.webp')} 1024w, ${src} 2048w, ${src.replace('.webp', '-2560.webp')} 2560w`; nxt.src = src;
      const mine = layer; (nxt.decode ? nxt.decode().catch(() => {}) : Promise.resolve()).then(() => { if (mine === layer) imgs.forEach((im, i) => im.classList.toggle('on', i === layer)); });
    };
    btns.forEach((b, i) => b.addEventListener('click', () => set(i)));
    set(0, true);
  }

  /* ---------- Postcards: develop as they arrive, drag to move ---------- */
  const snaps = $$('.cards li');
  if (snaps.length) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('developed'); io.unobserve(e.target); } }), { threshold: .45 });
    let z = 1;
    snaps.forEach((li) => {
      io.observe(li);
      let from = null, x = 0, y = 0, moved = false;
      li.addEventListener('dragstart', (e) => e.preventDefault());
      if (!matchMedia('(hover: hover)').matches) return;
      li.addEventListener('pointerdown', (e) => { if (e.button) return; from = [e.clientX - x, e.clientY - y, e.clientX, e.clientY]; moved = false; });
      addEventListener('pointermove', (e) => {
        if (!from) return;
        if (!moved && Math.hypot(e.clientX - from[2], e.clientY - from[3]) < 6) return;
        moved = true; li.classList.add('held'); x = e.clientX - from[0]; y = e.clientY - from[1];
        li.style.setProperty('--x', x + 'px'); li.style.setProperty('--y', y + 'px');
      });
      addEventListener('pointerup', () => { if (from) { from = null; li.classList.remove('held'); if (moved) li.style.zIndex = ++z; } });
      li.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
    });
  }

  /* ---------- The Ivory Standard: orbiting icons ---------- */
  const orbit = $('.orbit');
  if (orbit) {
    const nodes = $$('button', orbit), items = $$('.night-item'); let cur = 0, pos = 0, raf;
    const place = () => nodes.forEach((n, i) => {
      const a = (i - pos) / nodes.length * Math.PI * 2 + Math.PI / 2, R = orbit.clientWidth * .43, d = Math.sin(a);
      n.style.setProperty('--ox', Math.cos(a) * R + 'px'); n.style.setProperty('--oy', d * R * .34 + R * .1 + 'px');
      n.style.setProperty('--os', (.72 + .3 * d).toFixed(3)); n.style.setProperty('--oz', d > -.1 ? 3 : 0);
    });
    const go = (i) => {
      const n = nodes.length, target = pos + ((i - pos) % n + n * 1.5) % n - n / 2; cur = ((i % n) + n) % n;
      items.forEach((el, k) => { el.hidden = k !== cur; }); nodes.forEach((el, k) => el.setAttribute('aria-pressed', String(k === cur)));
      cancelAnimationFrame(raf); const s = pos, t0 = performance.now();
      const step = (now) => { const t = reduced ? 1 : clamp((now - t0) / 800), e = 1 - Math.pow(1 - t, 3); pos = s + (target - s) * e; place(); if (t < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    nodes.forEach((n, i) => n.addEventListener('click', () => go(i)));
    $$('.night-nav button').forEach((b) => b.addEventListener('click', () => go(cur + Number(b.dataset.dir))));
    addEventListener('resize', place); go(0);
  }

  /* ---------- Departures board ---------- */
  const board = $('.board');
  if (board) {
    const rows = $$('.flaps', board), AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ+ ';
    rows.forEach((r) => { const t = r.dataset.text; r.innerHTML = ''; [...t].forEach((ch) => { const s = document.createElement('span'); s.className = 'flap'; s.textContent = ch; r.append(s); }); });
    if (!reduced) new IntersectionObserver((es, io) => {
      if (!es[0].isIntersecting) return; io.disconnect();
      rows.forEach((r, ri) => [...r.children].forEach((s, i) => {
        const end = r.dataset.text[i]; let left = 4 + i + ri * 2;
        const id = setInterval(() => { s.textContent = left-- > 0 ? AZ[Math.random() * AZ.length | 0] : end; if (left < 0) clearInterval(id); }, 55);
      }));
    }, { threshold: .4 }).observe(board);
  }
})();

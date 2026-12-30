/* ==========================================================
   Digital Lighting Company – interactions
   ========================================================== */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const small = matchMedia('(max-width: 640px)').matches; // téléphone : version allégée
  const I = window.DLC_I18N;

  /* ---------------- Langue ---------------- */
  // Le texte français d'origine est mémorisé pour pouvoir revenir en FR
  $$('[data-i18n]').forEach(el => { el.dataset.fr = el.textContent; });
  $$('[data-i18n-html]').forEach(el => { el.dataset.fr = el.innerHTML; });
  let lang = localStorage.getItem('dlc-lang') || ((navigator.language || 'fr').startsWith('fr') ? 'fr' : (navigator.language || '').startsWith('ar') ? 'fr' : 'en');
  const t = k => (I[lang] && I[lang][k]) || (I.fr[k]) || k;

  function applyLang(l) {
    lang = l;
    document.documentElement.lang = l;
    localStorage.setItem('dlc-lang', l);
    $$('[data-i18n]').forEach(el => {
      const k = el.dataset.i18n;
      el.textContent = l === 'fr' ? el.dataset.fr : (I.en[k] || el.dataset.fr);
    });
    $$('[data-i18n-html]').forEach(el => {
      const k = el.dataset.i18nHtml;
      el.innerHTML = l === 'fr' ? el.dataset.fr : (I.en[k] || el.dataset.fr);
    });
    $('#contactForm [name=lang]').value = l;
    $$('.g-tag').forEach(tag => { tag.textContent = I.cats[l][tag.dataset.cat]; });
    if (moreBtn && expanded) moreBtn.textContent = t('js.less');
  }
  $('#langBtn').addEventListener('click', () => applyLang(lang === 'fr' ? 'en' : 'fr'));

  /* ---------------- Loader ---------------- */
  document.body.classList.add('loading');
  const finishLoad = () => {
    $('#loader').classList.add('done');
    document.body.classList.remove('loading');
    document.body.classList.add('ready');
    revealHero();
  };
  window.addEventListener('load', () => setTimeout(finishLoad, reduce || small ? 0 : 1400));
  setTimeout(finishLoad, 4500); // sécurité si une ressource tarde

  /* ---------------- Navigation ---------------- */
  const nav = $('#nav'), burger = $('#burger'), links = $('#navLinks');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  burger.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('#navLinks a').forEach(a => a.addEventListener('click', () => {
    links.classList.remove('open'); burger.setAttribute('aria-expanded', false); document.body.style.overflow = '';
  }));
  // Lien actif selon la section visible
  const navMap = $$('#navLinks a[href^="#"]').map(a => [a, $(a.getAttribute('href'))]).filter(x => x[1]);
  const secObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) navMap.forEach(([a, s]) => a.classList.toggle('active', s === e.target));
  }), { rootMargin: '-45% 0px -50% 0px' });
  navMap.forEach(([, s]) => secObs.observe(s));

  /* ---------------- Apparition au scroll ---------------- */
  const revObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); revObs.unobserve(e.target); }
  }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  function revealHero() { $$('.hero .reveal').forEach((el, i) => setTimeout(() => el.classList.add('in'), 300 + i * 150)); }
  $$('.reveal').forEach((el) => { if (!el.closest('.hero')) revObs.observe(el); });
  // léger décalage pour les éléments d'une même grille
  $$('.cards,.stats,.team-grid,.value-list,.adv-grid,.info-list').forEach(g => $$('.reveal', g).forEach((el, i) => el.style.transitionDelay = (i * 90) + 'ms'));

  /* ---------------- Compteurs ---------------- */
  const cntObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, end = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0, dur = 1800, t0 = performance.now();
    const step = now => {
      const p = Math.min((now - t0) / dur, 1), v = end * (1 - Math.pow(1 - p, 4));
      el.textContent = v.toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    };
    reduce ? el.textContent = end.toFixed(dec) : requestAnimationFrame(step);
    cntObs.unobserve(el);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => cntObs.observe(el));

  /* ---------------- Lumière qui suit la souris ---------------- */
  const cl = $('#cursorLight');
  let mx = -999, my = -999, cx = -999, cy = -999;
  if (fine && !reduce) {
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
    (function loop() { cx += (mx - cx) * .12; cy += (my - cy) * .12; cl.style.transform = `translate3d(${cx}px,${cy}px,0)`; requestAnimationFrame(loop); })();
  }
  // Effet projecteur sur les cartes
  $$('.spot').forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));

  /* ---------------- Inclinaison 3D + boutons magnétiques ---------------- */
  if (fine && !reduce) {
    const bindTilt = el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) scale(1.02)`;
      });
      el.addEventListener('pointerleave', () => el.style.transform = '');
    };
    $$('.tilt').forEach(bindTilt);
    $$('.magnetic').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px,${(e.clientY - r.top - r.height / 2) * .35}px)`;
      });
      b.addEventListener('pointerleave', () => b.style.transform = '');
    });
  }

  /* ---------------- Parallaxe ---------------- */
  const vbg = $('.values-bg');
  if (!reduce && !small && vbg) addEventListener('scroll', () => {
    const r = vbg.parentElement.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) vbg.style.transform = `translateY(${(r.top - innerHeight / 2) * -.12}px) scale(1.1)`;
  }, { passive: true });

  /* ---------------- Faisceaux lumineux (hero) ---------------- */
  const cv = $('#beams'), ctx = cv.getContext('2d');
  let W, H, DPR = Math.min(devicePixelRatio || 1, 2), beams = [], heroVisible = true, pointer = { x: .5, y: .3, active: false };
  const colors = [[47, 107, 255], [91, 140, 255], [54, 214, 255], [160, 120, 255], [255, 255, 255]];
  function size() {
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = W < 700 ? 4 : 12;
    beams = Array.from({ length: n }, (_, i) => ({
      x: (i + .5) / n,                       // position de la lyre en haut
      base: Math.PI / 2 + (Math.random() - .5) * .6,
      amp: .35 + Math.random() * .45,
      speed: .25 + Math.random() * .45,
      phase: Math.random() * Math.PI * 2,
      width: .045 + Math.random() * .05,
      c: colors[i % colors.length],
      a: .10 + Math.random() * .12
    }));
  }
  size(); addEventListener('resize', size);
  if (fine) $('#hero').addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(); pointer.x = (e.clientX - r.left) / r.width; pointer.y = (e.clientY - r.top) / r.height; pointer.active = true;
  });
  $('#hero').addEventListener('pointerleave', () => pointer.active = false);
  new IntersectionObserver(([e]) => heroVisible = e.isIntersecting).observe(cv);

  function draw(time) {
    if (reduce) { if (time) return; } else requestAnimationFrame(draw);
    if (!heroVisible && time) return;
    const s = time / 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const len = Math.hypot(W, H) * 1.1;
    beams.forEach((b, i) => {
      const ox = b.x * W, oy = -10;
      let ang = b.base + Math.sin(s * b.speed + b.phase) * b.amp;
      if (pointer.active) { // les lyres se tournent vers la souris
        const target = Math.atan2(pointer.y * H - oy, pointer.x * W - ox);
        ang = ang * .45 + target * .55;
      }
      const pulse = .75 + .25 * Math.sin(s * 1.7 + i);
      const [r, g, bl] = b.c, a = b.a * pulse;
      const ex = ox + Math.cos(ang) * len, ey = oy + Math.sin(ang) * len;
      const w = len * b.width;
      const px = -Math.sin(ang) * w, py = Math.cos(ang) * w;
      const grad = ctx.createLinearGradient(ox, oy, ex, ey);
      grad.addColorStop(0, `rgba(${r},${g},${bl},${a * 3})`);
      grad.addColorStop(.35, `rgba(${r},${g},${bl},${a})`);
      grad.addColorStop(1, `rgba(${r},${g},${bl},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(ox - 2, oy); ctx.lineTo(ex + px, ey + py); ctx.lineTo(ex - px, ey - py); ctx.lineTo(ox + 2, oy); ctx.closePath(); ctx.fill();
      // source lumineuse
      const sg = ctx.createRadialGradient(ox, oy + 6, 0, ox, oy + 6, 34);
      sg.addColorStop(0, `rgba(255,255,255,${.9 * pulse})`); sg.addColorStop(.3, `rgba(${r},${g},${bl},.5)`); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(ox, oy + 6, 34, 0, Math.PI * 2); ctx.fill();
    });
    // brume au sol
    ctx.globalCompositeOperation = 'source-over';
    const fog = ctx.createRadialGradient(W / 2, H * 1.05, 0, W / 2, H * 1.05, W * .7);
    fog.addColorStop(0, 'rgba(47,107,255,.22)'); fog.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, W, H);
  }
  if (reduce) draw(0); else requestAnimationFrame(draw);

  /* ---------------- Galerie ---------------- */
  const PHOTOS = [
    ['p20_1','corporate'],['p19_1','gala'],['p04_1','auto'],['p29_2','mapping'],['p06_0','concert'],
    ['p20_3','corporate'],['p19_3','gala'],['p10_0','auto'],['p07_0','concert'],['p26_3','corporate'],['p23_1','gala'],
    ['p12_1','auto'],['p13_1','concert'],['p27_3','corporate'],['p23_2','gala'],['p12_3','auto'],['p13_2','concert'],
    ['p31_2','corporate'],['p24_3','gala'],['p36_1','auto'],['p14_1','concert'],['p31_3','corporate'],['p14_2','concert'],
    ['p32_2','corporate'],['p15_1','concert'],['p32_3','corporate'],['p15_2','concert'],['p33_2','corporate'],['p16_1','concert'],
    ['p33_3','corporate'],['p16_2','concert'],['p17_1','concert'],['p18_1','concert'],['p18_3','concert'],['p21_1','concert'],
    ['p28_2','concert']
  ];
  const STEP = small ? 6 : 12;
  const gal = $('#gallery'), moreBtn = $('#moreBtn');
  let filter = 'all', shown = STEP, expanded = false, current = [];
  const galObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); galObs.unobserve(e.target); }
  }), { threshold: .1 });

  function renderGallery() {
    const list = PHOTOS.filter(p => filter === 'all' || p[1] === filter);
    current = list;
    const vis = list.slice(0, shown);
    gal.innerHTML = vis.map(([src, cat], i) =>
      `<figure class="g-item" data-i="${i}"><img src="assets/img/gallery/${src}-t.webp?v=4" alt="DLC – ${I.cats[lang][cat]}" loading="lazy" decoding="async"><span class="g-tag" data-cat="${cat}">${I.cats[lang][cat]}</span></figure>`
    ).join('');
    $$('.g-item', gal).forEach((el, i) => { el.style.transitionDelay = (i % STEP) * 50 + 'ms'; galObs.observe(el); });
    expanded = shown >= list.length;
    moreBtn.style.display = list.length > STEP ? '' : 'none';
    moreBtn.textContent = expanded ? t('js.less') : (lang === 'fr' ? moreBtn.dataset.fr : I.en['ref.more']);
  }
  $$('.filters button').forEach(b => b.addEventListener('click', () => {
    $$('.filters button').forEach(x => x.classList.toggle('active', x === b));
    filter = b.dataset.filter; shown = STEP; renderGallery();
  }));
  moreBtn.addEventListener('click', () => {
    if (expanded) { shown = STEP; renderGallery(); $('#references').scrollIntoView({ behavior: 'smooth' }); }
    else { shown += STEP * 2; renderGallery(); }
  });

  // Lightbox
  const lb = $('#lightbox'), lbImg = $('img', lb), lbCount = $('.lb-count', lb);
  let li = 0;
  const showLb = i => {
    li = (i + current.length) % current.length;
    lbImg.src = `assets/img/gallery/${current[li][0]}.webp?v=4`;
    lbImg.alt = 'DLC – ' + I.cats[lang][current[li][1]];
    lbCount.textContent = `${li + 1} / ${current.length}`;
  };
  gal.addEventListener('click', e => {
    const f = e.target.closest('.g-item'); if (!f) return;
    showLb(+f.dataset.i); lb.hidden = false; document.body.style.overflow = 'hidden'; $('.lb-close', lb).focus();
  });
  const closeLb = () => { lb.hidden = true; document.body.style.overflow = ''; };
  $('.lb-close', lb).addEventListener('click', closeLb);
  $('.lb-prev', lb).addEventListener('click', () => showLb(li - 1));
  $('.lb-next', lb).addEventListener('click', () => showLb(li + 1));
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') showLb(li - 1);
    if (e.key === 'ArrowRight') showLb(li + 1);
  });
  let tx = 0;
  lb.addEventListener('touchstart', e => tx = e.touches[0].clientX, { passive: true });
  lb.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) showLb(li + (d < 0 ? 1 : -1)); });

  /* ---------------- Formulaire de contact ---------------- */
  const form = $('#contactForm'), status = $('#formStatus'), btn = $('#submitBtn');
  form.ts.value = Date.now();
  $$('input,textarea', form).forEach(f => f.addEventListener('input', () => f.closest('.field')?.classList.remove('invalid')));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    status.className = 'form-status'; status.textContent = '';
    let valid = true;
    ['name', 'email', 'phone', 'message', 'event_date'].forEach(n => {
      const f = form.elements[n];
      const ok = f.checkValidity() && (n !== 'name' || f.value.trim().length >= 2) && (n !== 'message' || f.value.trim().length >= 10);
      f.closest('.field').classList.toggle('invalid', !ok);
      if (!ok) valid = false;
    });
    if (!valid) { status.classList.add('err'); status.textContent = t('js.check'); return; }
    if (!form.consent.checked) { $('#consentField').classList.add('invalid'); status.classList.add('err'); status.textContent = t('js.consent'); return; }

    const label = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> ${t('js.sending')}`;
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await res.json().catch(() => ({ ok: false, message: t('js.net') }));
      status.classList.add(data.ok ? 'ok' : 'err');
      status.textContent = data.message || (data.ok ? t('js.ok') : t('js.net'));
      if (data.ok) { form.reset(); form.ts.value = Date.now(); form.lang.value = lang; }
    } catch {
      status.classList.add('err'); status.textContent = t('js.net');
    } finally {
      btn.disabled = false; btn.innerHTML = label;
      if (lang === 'en') $('[data-i18n="f.send"]', btn).textContent = I.en['f.send'];
    }
  });

  form.consent.addEventListener('change', () => $('#consentField').classList.remove('invalid'));

  /* ---------------- Carte (chargée seulement sur demande : pas de cookies Google avant) ---------------- */
  $('#mapLoad')?.addEventListener('click', () => {
    const box = $('#map'), f = document.createElement('iframe');
    f.title = 'Carte DLC Sfax'; f.loading = 'lazy'; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = box.dataset.src;
    box.replaceChildren(f);
  });

  /* ---------------- Init ---------------- */
  $('#year').textContent = new Date().getFullYear();
  moreBtn.dataset.fr = moreBtn.textContent;
  renderGallery();
  applyLang(lang);
})();

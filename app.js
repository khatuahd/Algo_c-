/* app.js : comportements communs aux trois pages (aucune dépendance, fonctionne hors ligne). */
(function () {
  'use strict';
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');

  /* ---------- thème (appliqué tout de suite, avant le premier affichage) ---------- */
  const theme = () => store.get('algo-theme') || (dark.matches ? 'dark' : 'light');
  const applyTheme = () => {
    root.dataset.theme = theme();
    const b = document.getElementById('theme');
    if (b) {
      const d = theme() === 'dark';
      b.textContent = d ? '☀️' : '🌙';
      b.setAttribute('aria-label', d ? 'Passer en mode clair' : 'Passer en mode sombre');
      b.title = b.getAttribute('aria-label');
    }
  };
  applyTheme();
  dark.addEventListener('change', applyTheme);
  root.classList.add('js');
  if (!('onpagereveal' in window)) root.classList.add('no-vt');

  /* les scripts des leçons demandent un défilement animé : on respecte le réglage « moins d'animations » */
  const nativeScroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (o) {
    if (motion.matches && o && typeof o === 'object') o = Object.assign({}, o, { behavior: 'auto' });
    return nativeScroll.call(this, o);
  };

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  };
  const text = (n, drop) => {
    const c = n.cloneNode(true);
    if (drop) $$(drop, c).forEach(x => x.remove());
    return c.textContent.trim();
  };
  const strip = html => text(el('div', '', html));
  const behavior = () => (motion.matches ? 'auto' : 'smooth');

  /* ---------- glossaire ---------- */
  const GLOSSARY = [
    ['compilateur', /compilateurs?/i, 'Programme qui traduit le code que vous écrivez en instructions que l\'ordinateur comprend.'],
    ['compilation', /compilation/i, 'La traduction du code source en programme exécutable.'],
    ['variable', /variables?/i, 'Une case de la mémoire, avec un nom, qui contient une valeur pouvant changer.'],
    ['constante', /constantes?/i, 'Une case de la mémoire dont la valeur ne change jamais.'],
    ['boucle', /boucles?/i, 'Un bloc d\'instructions que l\'on répète plusieurs fois.'],
    ['condition', /conditions?/i, 'Une question dont la réponse est Vrai ou Faux. Elle sert à décider quoi faire.'],
    ['algorithme', /algorithmes?/i, 'Une suite d\'étapes précises pour résoudre un problème.'],
    ['pseudocode', /pseudocode/i, 'Un algorithme écrit avec des mots simples, avant de le traduire en langage de programmation.'],
    ['affectation', /affectations?/i, 'Ranger une valeur dans une variable.'],
    ['exécutable', /exécutables?/i, 'Le fichier produit par le compilateur, que l\'on peut lancer.'],
    ['code source', /code source/i, 'Le texte du programme, tel que vous l\'écrivez.'],
    ['booléen', /booléens?/i, 'Un type qui n\'a que deux valeurs : Vrai ou Faux.'],
    ['terminal', /terminal/i, 'Une fenêtre où l\'on tape des commandes au clavier.'],
    ['bibliothèque', /bibliothèques?/i, 'Du code déjà écrit que votre programme peut réutiliser.'],
    ['interpréteur', /interpréteurs?/i, 'Programme qui lit et exécute le code au fur et à mesure.']
  ];
  const LETTER = /[A-Za-zÀ-ÿ0-9_]/;
  const SKIP = 'a,button,summary,code,pre,h1,h2,h3,h4,label,.gl,.screen,.codebox,.cb,svg';
  const seen = new WeakSet();
  let tip, tipFor;

  function glossary(scope) {
    $$('.view p, .view li, .view .txt', scope).forEach(block => {
      if (seen.has(block)) return;
      seen.add(block);
      markTerms(block);
    });
  }
  function markTerms(block) {
    const area = block.closest('.card, .pane, .corr, .block') || block.parentNode;
    GLOSSARY.forEach(([term, re, def]) => {
      if ($('.gl[data-t="' + term + '"]', area)) return;
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (node.parentElement.closest(SKIP)) continue;
        const m = re.exec(node.data);
        if (!m || LETTER.test(node.data[m.index - 1] || ' ') || LETTER.test(node.data[m.index + m[0].length] || ' ')) continue;
        const word = node.splitText(m.index);
        word.splitText(m[0].length);
        const span = el('span', 'gl');
        span.tabIndex = 0;
        span.dataset.t = term;
        span.dataset.def = def;
        span.setAttribute('aria-label', m[0] + ' : ' + def);
        word.replaceWith(span);
        span.appendChild(word);
        break;
      }
    });
  }
  const glossTarget = e => {
    const t = e.composedPath()[0];
    return t && t.closest ? t.closest('.gl') : null;
  };
  function showTip(g) {
    tipFor = g;
    tip.innerHTML = '<b></b> ';
    tip.firstChild.textContent = g.dataset.t;
    tip.append(g.dataset.def);
    tip.hidden = false;
    const r = g.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, root.clientWidth - w - 8)) + 'px';
    tip.style.top = (r.bottom + h + 12 > innerHeight ? r.top - h - 8 : r.bottom + 8) + 'px';
  }
  const hideTip = () => { tipFor = null; tip.hidden = true; };

  /* ---------- onglets Algorithme | C++ : clavier + dernier choix mémorisé ---------- */
  const TABLISTS = '.cb-bar, .cbar .seg, .seg-l';
  const isCpp = b => /C\+\+/.test(b.textContent);
  const tabsOf = list => $$('button:not(.cp):not(.copy)', list);
  const selected = b => b.classList.contains('on') || b.getAttribute('aria-selected') === 'true';
  const syncTabs = list => tabsOf(list).forEach(b => {
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', selected(b) && (!list.matches('.cb-bar') || b.classList.contains('on')));
    b.tabIndex = b.getAttribute('aria-selected') === 'true' ? 0 : -1;
  });
  function tabs(scope) {
    $$(TABLISTS, scope).forEach(list => {
      const all = tabsOf(list);
      if (all.length < 2 || list.dataset.tabs) return;
      list.dataset.tabs = '1';
      list.setAttribute('role', 'tablist');
      list.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || !all.includes(b)) return;
        if (e.isTrusted) store.set('algo-lang', isCpp(b) ? 'cpp' : 'algo');
        setTimeout(() => {
          if (list.matches('.cb-bar')) all.forEach(x => x.setAttribute('aria-selected', x.classList.contains('on')));
          syncTabs(list);
        });
      });
      list.addEventListener('keydown', e => {
        const i = all.indexOf(e.target);
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
        if (i < 0 || to === undefined) return;
        e.preventDefault();
        e.stopPropagation(); /* les flèches pilotent aussi les animations : pas ici */
        const b = all[(to + all.length) % all.length];
        b.click(); b.focus();
        store.set('algo-lang', isCpp(b) ? 'cpp' : 'algo');
      });
      const wanted = store.get('algo-lang');
      if (wanted) {
        const b = all.find(x => isCpp(x) === (wanted === 'cpp'));
        if (b && !selected(b)) b.click();
      }
      syncTabs(list);
    });
  }

  /* ---------- copier ---------- */
  function copy(value, button) {
    const done = ok => {
      button.textContent = ok ? 'Copié ✓' : 'Copie impossible';
      setTimeout(() => { button.textContent = 'Copier'; }, 1500);
    };
    const fallback = () => {
      const area = el('textarea');
      area.value = value;
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { /* refusé */ }
      area.remove();
      done(ok);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(value).then(() => done(true), fallback);
    else fallback();
  }
  function copyButtons(scope) {
    $$('.screen, .codep', scope).forEach(box => {
      const code = box.matches('.codep');
      if ($(':scope > .copy-btn', box) || !$(code ? '.ln' : '.scr .w', box)) return;
      const b = el('button', 'copy-btn', 'Copier');
      b.type = 'button';
      b.setAttribute('aria-label', code ? 'Copier le code' : 'Copier les commandes');
      b.addEventListener('click', () => copy(code
        ? $$('.ln > span:last-child', box).map(x => x.textContent).join('\n')
        : $$('.scr .w', box).map(x => x.textContent).join('\n'), b));
      box.appendChild(b);
    });
  }

  /* ---------- encadrés et réponses ---------- */
  function callouts(scope) {
    $$('.warn, .tip', scope).forEach(c => {
      if (c.dataset.call) return;
      const start = c.textContent.trim();
      c.dataset.call = /^(À retenir|Vérification)/.test(start) ? 'key' : c.classList.contains('tip') || /^Pour aller plus loin/.test(start) ? 'idea' : 'care';
      const label = { key: '✅ À retenir', idea: '💡 Astuce', care: '⚠️ Attention' }[c.dataset.call];
      c.prepend(el('span', 'call-label', label));
    });
    $$('.qa .ans', scope).forEach(a => {
      if (!$(':scope > .ans-label', a)) a.prepend(el('span', 'ans-label', 'Réponse'));
    });
  }

  /* Certaines leçons de TD 1 sont isolées (shadow DOM) : on leur applique les mêmes aides. */
  const SHADOW_CSS = `
    :host { font-size: 17px; }
    .lab { grid-template-columns: minmax(0, 1fr); }
    .lab > *, .lab-grid > * { min-width: 0; }
    @media (max-width: 760px) { .lab-grid { grid-template-columns: minmax(0, 1fr); } }
    p, li { max-width: 70ch; }
    button:focus-visible, [tabindex]:focus-visible, input:focus-visible, summary:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
    .gl { border-bottom: 2px dotted var(--accent); cursor: help; }
    .screen, .codep { position: relative; }
    .copy-btn { position: absolute; top: 6px; right: 6px; font: 700 13px var(--font-b); color: #e6edff; background: #26345a; border: 1px solid #5a6b9a; border-radius: 8px; padding: 4px 10px; cursor: pointer; }
    .retenir b { color: var(--retenir, #8a5d00); }
    .aff2-kind.is-special { color: var(--retenir, #8a5d00); }
    .np-start { background: var(--veil, rgba(246,248,253,.82)); }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }`;
  const watched = new WeakSet();
  function shadows() {
    return $$('.ohost, #labhost, #introhost').map(h => h.shadowRoot).filter(Boolean);
  }
  function enhance() {
    [document].concat(shadows()).forEach(scope => {
      if (scope !== document && !watched.has(scope)) {
        watched.add(scope);
        const s = el('style'); s.textContent = SHADOW_CSS; scope.appendChild(s);
        new MutationObserver(schedule).observe(scope, { childList: true, subtree: true });
      }
      tabs(scope); copyButtons(scope); callouts(scope);
      if (scope === document) glossary(document);
      else $$('p, li', scope).forEach(p => { if (!seen.has(p)) { seen.add(p); markTerms(p); } });
    });
  }

  /* ---------- plan du site : une liste d'étapes par page ---------- */
  function plan() {
    if (document.body.classList.contains('p-td1')) {
      const m = location.hash.match(/^#ex([1-7])$/);
      const steps = [{ id: 'notions', hash: '#notions', short: 'Notions du cours', label: 'Notions du cours', group: 'Le cours' }];
      /* EX est défini par le script de td1.html */
      /* global EX */
      EX.forEach((e, i) => steps.push({ id: 'ex' + (i + 1), hash: '#ex' + (i + 1), short: 'Ex ' + (i + 1), label: 'Ex ' + (i + 1) + ' · ' + strip(e.title), group: 'Correction des exercices', ex: i + 1 }));
      return { name: 'Partie 1 · TD 1 Algorithmique', steps, current: m ? 'ex' + m[1] : 'notions',
        next: { href: 'tp1.html#notions/n1', label: 'Partie 2 · TP 1 C++' }, prev: { href: 'index.html', label: 'Accueil' } };
    }
    const groups = { notions: 'Notions C++', premier: 'Comment fonctionne g++', corrections: 'Correction des exercices' };
    const steps = [];
    Object.keys(groups).forEach(view => $$('[data-rail="' + view + '"] button').forEach(b => {
      const id = b.dataset.p, label = text(b, 'i'), ex = view === 'corrections' ? +id.slice(2) : 0;
      steps.push({ id, view, hash: '#' + view + '/' + id, short: ex ? 'Ex ' + ex : label, label: ex ? 'Ex ' + ex + ' · ' + label : label, group: groups[view], ex, locked: b.disabled });
    }));
    const on = $('.view.on .pane.on');
    return { name: 'TP 1 C++', steps, current: on ? on.dataset.pane : 'n1',
      prev: { href: 'td1.html#ex7', label: 'Partie 1 · TD 1' }, next: { href: 'index.html', label: 'Retour à l\'accueil' } };
  }

  function sections() {
    if (document.body.classList.contains('p-td1')) {
      if (!$('#v-ex').hidden) return $$('#v-ex .block > h3').map(h => ({ node: h, label: text(h, '.nb') }));
      return [{ node: $('#v-notions'), label: 'Pas à pas' }]
        .concat($$('#v-notions .ogroup > h2').map(h => ({ node: h, label: text(h, '.gn') })))
        .concat([{ node: $('#sandbox h2'), label: text($('#sandbox h2')) }]);
    }
    return $$('.view.on .pane.on h2, .view.on .pane.on h3').map(h => ({ node: h, label: text(h) }));
  }

  /* ---------- sommaire, fil d'Ariane, progression, précédent / suivant ---------- */
  let lastView = '', spied = [];

  function goTo(hash) {
    if (location.hash !== hash) location.hash = hash;
    setTimeout(() => window.scrollTo({ top: 0, behavior: behavior() }), 0);
  }
  const stepLink = (s, cls, html) => {
    if (s.locked) {
      const n = el('span', cls + ' locked', html + '<small>🔒 Disponible bientôt</small>');
      n.title = 'Disponible bientôt : la correction arrive après la séance.';
      n.tabIndex = 0;
      return n;
    }
    const a = el('a', cls, html);
    a.href = s.hash;
    a.addEventListener('click', e => { e.preventDefault(); goTo(s.hash); if (narrow.matches) $('#toc').open = false; });
    return a;
  };

  function drawToc(p, secs) {
    const nav = $('#toc nav');
    nav.textContent = '';
    let group = '', list;
    p.steps.forEach(s => {
      if (s.group !== group) {
        group = s.group;
        nav.appendChild(el('p', 'toc-group', group));
        list = nav.appendChild(el('ul'));
      }
      const li = list.appendChild(el('li'));
      const link = li.appendChild(stepLink(s, 'toc-link', s.label));
      if (s.id !== p.current) return;
      link.setAttribute('aria-current', 'page');
      if (secs.length < 2) return;
      const sub = li.appendChild(el('ul', 'toc-sub'));
      secs.forEach(sec => {
        const b = sub.appendChild(el('li')).appendChild(el('button'));
        b.type = 'button';
        b.textContent = sec.label;
        b.addEventListener('click', () => {
          if (narrow.matches) $('#toc').open = false;
          sec.node.scrollIntoView({ behavior: behavior(), block: 'start' });
        });
        sec.button = b;
      });
    });
  }

  function drawCrumbs(p, s) {
    const items = [['Accueil', 'index.html'], [p.name, p.steps[0].hash]];
    if (s.ex && s.view) items.push(['Correction', '#corrections/ex1']);
    if (s.view === 'premier') items.push(['g++', '#premier/p1']);
    items.push([s.short, null]);
    const ol = el('ol');
    items.forEach(([label, href]) => {
      const li = ol.appendChild(el('li'));
      const n = li.appendChild(el(href ? 'a' : 'span'));
      n.textContent = label;
      if (href) n.href = href; else n.setAttribute('aria-current', 'page');
    });
    $('#crumbs').replaceChildren(ol);
  }

  function drawSteps(p, s) {
    const box = $('#steps');
    box.hidden = !s.ex;
    if (!s.ex) return;
    const all = p.steps.filter(x => x.ex);
    box.innerHTML = '<p>Étape <b>' + s.ex + '</b> sur ' + all.length + '</p><ol aria-label="Exercices"></ol>';
    all.forEach(x => {
      const dot = $('ol', box).appendChild(el('li')).appendChild(stepLink(x, 'dot' + (x.ex < s.ex ? ' before' : ''), x.locked ? '🔒' : String(x.ex)));
      $$('small', dot).forEach(n => n.remove());
      dot.setAttribute('aria-label', x.label + (x.locked ? ' : disponible bientôt' : ''));
      if (x === s) dot.setAttribute('aria-current', 'step');
    });
  }

  function drawPager(p, i) {
    const side = (step, outer, dir) => {
      const word = dir === 'prev' ? '← Précédent' : 'Suivant →';
      if (step) return stepLink(step, 'pg ' + dir, '<span>' + word + '</span><b>' + step.label + '</b>');
      const a = el('a', 'pg ' + dir, '<span>' + word + '</span><b>' + outer.label + '</b>');
      a.href = outer.href;
      return a;
    };
    const after = p.steps[i + 1];
    const nodes = [side(p.steps[i - 1], p.prev, 'prev'), side(after && !after.locked ? after : null, p.next, 'next')];
    /* suite verrouillée : on la montre grisée, et « Suivant » propose une autre sortie */
    if (after && after.locked) {
      const soon = stepLink(after, 'pg soon', '<b>' + after.label + '</b>');
      nodes.push(soon);
    }
    $('#pager').replaceChildren(...nodes);
  }

  function navigation() {
    if (!$('#toc')) return;
    const p = plan();
    const i = Math.max(0, p.steps.findIndex(s => s.id === p.current));
    const secs = sections();
    const key = p.current + '|' + secs.map(s => s.label).join('|');
    if (key === lastView && spied.every((s, n) => s.node === secs[n].node)) return;
    lastView = key; spied = secs;
    const s = p.steps[i];
    drawToc(p, secs); drawCrumbs(p, s); drawSteps(p, s); drawPager(p, i);
    $('#toc summary span').textContent = s.short;
    onScroll();
  }

  /* ---------- défilement : barre de lecture, section en cours, retour en haut ---------- */
  function onScroll() {
    const max = root.scrollHeight - innerHeight;
    const bar = $('#reading');
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, scrollY / max) : 0) + ')';
    const up = $('#up');
    if (up) up.classList.toggle('show', scrollY > 400);
    if (!spied.length) return;
    const line = Math.min(260, innerHeight * 0.35);
    let cur = spied[0];
    spied.forEach(s => { if (s.node.getBoundingClientRect().top <= line) cur = s; });
    if (max > 0 && scrollY >= max - 2) cur = spied[spied.length - 1];
    spied.forEach(s => { if (s.button) s.button.classList.toggle('spy', s === cur); });
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; enhance(); navigation(); }, 30);
  }

  const narrow = matchMedia('(max-width: 1079px)');

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    const b = $('#theme');
    if (b) b.addEventListener('click', () => { store.set('algo-theme', theme() === 'dark' ? 'light' : 'dark'); applyTheme(); });

    document.body.append(
      Object.assign(el('div', 'reading'), { id: 'reading' }),
      Object.assign(el('button', 'up', '↑ <span>Retour en haut</span>'), { id: 'up', type: 'button' })
    );
    tip = document.body.appendChild(el('div', 'gl-tip'));
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    $('#up').setAttribute('aria-label', 'Retour en haut');
    $('#up').addEventListener('click', () => { window.scrollTo({ top: 0, behavior: behavior() }); $('#contenu').focus({ preventScroll: true }); });

    document.addEventListener('pointerover', e => { const g = glossTarget(e); if (g) showTip(g); else if (tipFor && e.pointerType === 'mouse') hideTip(); });
    document.addEventListener('focusin', e => { const g = glossTarget(e); if (g) showTip(g); else hideTip(); });
    document.addEventListener('click', e => { const g = glossTarget(e); if (g) showTip(g); else hideTip(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
    addEventListener('scroll', () => { if (tipFor) hideTip(); onScroll(); }, { passive: true });
    addEventListener('resize', onScroll);

    /* lien « Aller au contenu » : ne pas toucher à l'adresse, qui sert à la navigation */
    const skip = $('.skip');
    if (skip) skip.addEventListener('click', e => { e.preventDefault(); $('#contenu').focus(); });

    const toc = $('#toc');
    if (toc) {
      const fit = () => { toc.open = !narrow.matches; };
      fit();
      narrow.addEventListener('change', fit);
      $('summary', toc).addEventListener('click', e => { if (!narrow.matches) e.preventDefault(); });
    }
    /* liens internes du TP 1 (boutons de renvoi) : revenir en haut du contenu */
    document.addEventListener('click', e => { if (e.target.closest('[data-goto]')) window.scrollTo({ top: 0 }); });

    enhance(); navigation(); onScroll();
    new MutationObserver(schedule).observe($('main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    addEventListener('hashchange', schedule);
    /* arrivée directe sur un exercice : commencer en haut de page */
    addEventListener('load', schedule);
  });
})();

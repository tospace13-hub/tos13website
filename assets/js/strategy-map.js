/* Strategy map (/strategies/). Data: assets/data/strategies.json (cards, layout, families)
   and assets/data/roadmap.json (organisations already doing each strategy; written by
   Cloé's `cloe roadmap export`, team-approved entries only). All data is rendered as text. */
(function () {
  var CAT = { D: 'Digitalisation', S: 'Sustainability', E: 'Stakeholder Engagement', B: 'Business and Finance' };
  var KIND = { company: 'Company', school: 'School', research: 'Research organisation', government: 'Government', ngo: 'Non-profit', network: 'Network' };
  var C = [], K = [], R = {}, mode = 'cat', sel = 9, q = '';
  var svg = document.getElementById('sm-svg'), panel = document.getElementById('sm-panel');
  var ctx = document.createElement('canvas').getContext('2d');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https:\/\//i.test(String(u || '')) ? u : null; }
  function col(i) { return mode === 'cat' ? 'var(--' + C[i].p + ')' : 'var(--c' + C[i].k + ')'; }
  function acts(i) { var a = R[C[i].id]; return Array.isArray(a) ? a : []; }
  function short(n) {
    var m = { 'Data Science, Artificial Intelligence, and Machine Learning': 'DS, AI and ML', 'Technology Readiness Levels / Society Readiness Levels': 'TRL / SRL', 'Socioeconomic and Governmental Factors': 'Socioeconomic factors', 'Considering More-than-Human Ecosystems': 'More-than-human ecosystems', 'Building Product-Service Ecosystems': 'Product-service ecosystems', 'Closed Loop Water and Renewable Energy': 'Closed-loop water and energy', 'Blockchain and Unique ID technologies': 'Blockchain and unique IDs' };
    var s = n.replace(/\s*\(.*?\)\s*/g, ' ').trim();
    Object.keys(m).forEach(function (k) { if (n.indexOf(k) === 0) s = m[k]; });
    return s;
  }
  function hull(P) {
    if (P.length < 3) return P.slice();
    P = P.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i, p;
    for (i = 0; i < P.length; i++) { p = P[i]; while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (i = P.length - 1; i >= 0; i--) { p = P[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  function hit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

  function draw() {
    var W = svg.clientWidth, H = svg.clientHeight; if (!W || !C.length) return;
    var narrow = W < 560, pad = narrow ? 38 : 60, r = narrow ? 6 : 7.5;
    var pts = C.map(function (c) { return [pad + c.x * (W - 2 * pad), pad + 12 + c.y * (H - 2 * pad - 12)]; });
    var out = '', placed = pts.map(function (p) { return { x: p[0] - r, y: p[1] - r, w: 2 * r, h: 2 * r }; });
    K.forEach(function (k, ci) {
      var P = pts.filter(function (p, i) { return C[i].k === ci; }), h = hull(P);
      var d = 'M' + h.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('L') + (h.length > 2 ? 'Z' : '');
      out += '<path d="' + d + '" fill="var(--c' + ci + ')" stroke="var(--c' + ci + ')" stroke-width="' + (narrow ? 30 : 40) + '" stroke-linejoin="round" stroke-linecap="round" opacity=".2"/>';
    });
    C[sel].nb.forEach(function (n) {
      out += '<line x1="' + pts[sel][0] + '" y1="' + pts[sel][1] + '" x2="' + pts[n[0]][0] + '" y2="' + pts[n[0]][1] + '" stroke="#0A0A0A" stroke-opacity="' + (0.15 + n[1] * 0.5).toFixed(2) + '" stroke-width="' + (1 + n[1] * 2.5).toFixed(1) + '"/>';
    });
    ctx.font = '700 12.5px Inter, sans-serif';
    K.forEach(function (k, ci) {
      var P = pts.filter(function (p, i) { return C[i].k === ci; });
      var cx = P.reduce(function (s, p) { return s + p[0]; }, 0) / P.length;
      var top = Math.min.apply(null, P.map(function (p) { return p[1]; })), bot = Math.max.apply(null, P.map(function (p) { return p[1]; }));
      var t = narrow ? String(ci + 1) : k.n, w = ctx.measureText(t).width, g = narrow ? 20 : 26;
      var cand = [[cx - w / 2, top - g], [cx - w / 2, bot + g - 14]];
      P.slice().sort(function (a, b) { return a[1] - b[1]; }).forEach(function (p) { cand.push([p[0] - w / 2, p[1] - g], [p[0] + 12, p[1] - g], [p[0] - w - 12, p[1] - g], [p[0] - w / 2, p[1] + 12]); });
      var box = null;
      for (var j = 0; j < cand.length; j++) {
        var b = { x: Math.max(4, Math.min(W - w - 4, cand[j][0])), y: cand[j][1], w: w, h: 16 };
        if (b.y < 4 || b.y + 16 > H - 4) continue;
        if (placed.some(function (o) { return hit(b, o); })) continue;
        box = b; break;
      }
      if (!box) box = { x: Math.max(4, Math.min(W - w - 4, cand[0][0])), y: Math.max(4, cand[0][1]), w: w, h: 16 };
      placed.push(box);
      out += '<text class="cl" x="' + box.x.toFixed(1) + '" y="' + (box.y + 12).toFixed(1) + '">' + esc(t) + '</text>';
    });
    C.forEach(function (c, i) {
      var m = !q || (c.n + ' ' + c.d + ' ' + c.v + ' ' + c.h).toLowerCase().indexOf(q) > -1;
      var cls = 'pt' + (i === sel ? ' sel' : '') + (m ? '' : ' dim') + (acts(i).length ? ' has' : '');
      out += '<g class="' + cls + '" data-i="' + i + '" tabindex="0" role="button" aria-label="' + esc(c.n) + '"><circle cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="' + (i === sel ? r + 2 : r) + '" fill="' + col(i) + '"/><title>' + esc(c.n) + '</title></g>';
    });
    if (!narrow) {
      ctx.font = '500 12px Inter, sans-serif';
      var order = C.map(function (c, i) { return i; }).sort(function (a, b) { return (b === sel) - (a === sel); });
      order.forEach(function (i) {
        var t = short(C[i].n), w = ctx.measureText(t).width, px = pts[i][0], py = pts[i][1];
        var cs = [[px + r + 4, py - 7], [px - r - 4 - w, py - 7], [px - w / 2, py - r - 16], [px - w / 2, py + r + 2]];
        for (var j = 0; j < cs.length; j++) {
          var b = { x: cs[j][0], y: cs[j][1], w: w, h: 14 };
          if (b.x < 2 || b.x + w > W - 2 || b.y < 2 || b.y + 14 > H - 2) continue;
          if (placed.some(function (o) { return hit(b, o); })) continue;
          placed.push(b);
          out += '<text class="nm" x="' + b.x.toFixed(1) + '" y="' + (b.y + 11).toFixed(1) + '">' + esc(t) + '</text>';
          break;
        }
      });
    }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out;
  }

  function renderPanel() {
    var c = C[sel], k = K[c.k], a = acts(sel);
    var actHtml = a.length
      ? '<ul class="sm-act">' + a.map(function (x) {
          var ev = (x.evidence || []).map(function (e) { var u = safeUrl(e.url); return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(e.title || 'Source') + '</a>' : ''; }).filter(Boolean).join(' · ');
          return '<li><strong>' + esc(x.name) + '</strong>' + (x.kind && KIND[x.kind] ? ' <span class="sm-tag">' + KIND[x.kind] + (x.region ? ', ' + esc(x.region) : '') + '</span>' : '') + '<br>' + esc(x.what) + (ev ? '<br>' + ev : '') + '</li>';
        }).join('') + '</ul>'
      : '<p class="sm-empty">Not mapped yet. Cloé (AI) is gathering which Dutch organisations already do this; the team checks each one before it appears here.</p>';
    var u = safeUrl(c.u);
    panel.innerHTML = '<span class="sm-tag"><i class="d" style="background:var(--' + c.p + ')"></i>' + esc(CAT[c.p]) + '</span>' +
      '<h2>' + esc(c.n) + '</h2><p>' + esc(c.d) + '</p>' +
      '<div class="sm-h">Already doing this in the Netherlands</div>' + actHtml +
      '<div class="sm-h">Family</div><p><span class="sm-tag" style="color:var(--black)"><i class="d" style="background:var(--c' + c.k + ')"></i>' + esc(k.n) + '</span></p>' +
      '<div class="sm-h">Most similar strategies</div><ul class="sm-nb">' + c.nb.map(function (n) { return '<li><button data-i="' + n[0] + '"><span>' + esc(C[n[0]].n) + '</span><b>' + n[1].toFixed(2) + '</b></button></li>'; }).join('') + '</ul>' +
      (c.v ? '<p class="sm-q"><strong>Vocational question:</strong> ' + esc(c.v) + '</p>' : '') +
      (c.h ? '<p class="sm-q"><strong>Higher-education question:</strong> ' + esc(c.h) + '</p>' : '') +
      (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">Read the full card on circularloopholes.net</a>' : '');
  }

  function renderKey() {
    document.getElementById('sm-key').innerHTML = mode === 'cat'
      ? Object.keys(CAT).map(function (p) { return '<span><i class="d" style="background:var(--' + p + ')"></i>' + CAT[p] + '</span>'; }).join('') + '<span><i class="d" style="border:1.5px dashed #0A0A0A"></i>Organisations mapped</span>'
      : '<span>Dots coloured by family, listed below the map</span>';
  }

  function renderFams() {
    document.getElementById('sm-fams').innerHTML = K.map(function (k, ci) {
      var m = C.map(function (c, i) { return [c, i]; }).filter(function (x) { return x[0].k === ci; });
      return '<div class="sm-fam" style="--cc:var(--c' + ci + ')"><h3>' + (ci + 1) + '. ' + esc(k.n) + '</h3><p>' + esc(k.b) + '</p><div class="sm-chips">' +
        m.map(function (x) { return '<button class="sm-chip" data-i="' + x[1] + '"><i class="d" style="background:var(--' + x[0].p + ')"></i>' + esc(short(x[0].n)) + '</button>'; }).join('') +
        '</div><div class="sm-meta">' + m.length + ' strategies</div></div>';
    }).join('');
  }

  function pick(i) { sel = i; draw(); renderPanel(); }
  function setMode(m) {
    mode = m;
    document.getElementById('sm-cat').setAttribute('aria-pressed', m === 'cat');
    document.getElementById('sm-clu').setAttribute('aria-pressed', m === 'clu');
    renderKey(); draw();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.sm [data-i]'); if (!t) return;
    pick(+t.getAttribute('data-i'));
    if (t.classList.contains('sm-chip')) svg.parentNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  svg.addEventListener('keydown', function (e) {
    var t = e.target.closest('.pt');
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+t.getAttribute('data-i')); }
  });
  document.getElementById('sm-cat').addEventListener('click', function () { setMode('cat'); });
  document.getElementById('sm-clu').addEventListener('click', function () { setMode('clu'); });
  document.getElementById('sm-q').addEventListener('input', function (e) { q = e.target.value.trim().toLowerCase(); draw(); });

  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  Promise.all([getJSON(window.SM_DATA), getJSON(window.SM_ROADMAP).catch(function () { return { strategies: {} }; })])
    .then(function (res) {
      C = res[0].cards; K = res[0].clusters; R = (res[1] && res[1].strategies) || {};
      renderKey(); renderFams(); renderPanel();
      var ro = new ResizeObserver(draw); ro.observe(svg);
      if (document.fonts) document.fonts.ready.then(draw);
    })
    .catch(function () { panel.innerHTML = '<p>The map could not load. Reload the page, or email hello@space13.to if it keeps happening.</p>'; });
})();

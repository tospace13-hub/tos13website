// ReSoul co-design board editor (roadmap, requirements, work packages, partners).
//
// Shared mode (site.resoul_boards_endpoint set): every change is sent to the
// boards backend (_tools/resoul-boards/Code.gs), which stores the board and
// logs each change with time and author. Other people's changes are fetched
// every few seconds.
// Local mode (no endpoint): the board is kept in this browser only.
(function () {
  'use strict';

  var cfg = JSON.parse(document.getElementById('board-config').textContent);
  var board = document.getElementById('editor');
  var canvas = board.querySelector('.board-canvas');
  var statusEl = document.getElementById('ed-status');
  var endpoint = (cfg.endpoint || '').trim();
  var shared = !!endpoint;
  var COLOURS = ['yellow', 'white', 'mint', 'lilac'];
  var K = 'resoul-board-' + cfg.id;
  var KEY_LOCAL = K + '-v1';       // local mode: the board itself
  var KEY_CACHE = K + '-cache';    // shared mode: last state seen from the server
  var KEY_QUEUE = K + '-queue';    // shared mode: changes not yet confirmed by the server
  var POLL_MS = 8000;

  var rows = (cfg.rows || []).concat(cfg.extraRows || []).map(function (r) {
    return { id: String(r.id), title: r.title || r.name || '', text: r.text || '' };
  });
  var fixedCols = (cfg.cols || []).map(function (c) { return { id: String(c.id), name: c.name || c.label || '' }; });
  var locked = ((cfg.published && cfg.published.notes) || []).filter(function (n) { return n.locked; });

  var state = { cols: [], notes: [] };
  var version = 0;
  var queue = [];
  var sending = false;
  var dragging = false;
  var renderPending = false;

  // ---------- storage helpers ----------
  function get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function put(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }
  function clean(d) {
    d = d && typeof d === 'object' ? d : {};
    return {
      cols: (Array.isArray(d.cols) ? d.cols : []).map(function (c) { return { id: String(c.id), name: String(c.name || '') }; }),
      notes: (Array.isArray(d.notes) ? d.notes : []).filter(function (n) { return !n.locked; }).map(function (n) {
        return { id: String(n.id), col: String(n.col), row: String(n.row), text: String(n.text || ''), colour: COLOURS.indexOf(n.colour) >= 0 ? n.colour : COLOURS[0] };
      })
    };
  }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function setStatus(text, warn) { statusEl.textContent = text; statusEl.classList.toggle('is-warn', !!warn); }
  function clock() { return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

  // ---------- changes ----------
  // The same rules as apply_() in _tools/resoul-boards/Code.gs.
  function apply(s, op) {
    var find = function (list, id) { return list.filter(function (x) { return x.id === id; })[0]; };
    var n, c;
    if (op.t === 'note.add') { if (!find(s.notes, op.note.id)) s.notes.push(copy(op.note)); }
    else if (op.t === 'note.set') {
      n = find(s.notes, op.id); if (!n) return;
      ['text', 'col', 'row', 'colour'].forEach(function (k) { if (op[k] != null) n[k] = op[k]; });
    }
    else if (op.t === 'note.del') { s.notes = s.notes.filter(function (x) { return x.id !== op.id; }); }
    else if (op.t === 'col.add') { if (!find(s.cols, op.col.id)) s.cols.push(copy(op.col)); }
    else if (op.t === 'col.set') { c = find(s.cols, op.id); if (c) c.name = op.name; }
    else if (op.t === 'col.del') {
      s.cols = s.cols.filter(function (x) { return x.id !== op.id; });
      s.notes = s.notes.filter(function (x) { return x.col !== op.id; });
    }
  }

  // Record a change: apply it here at once, then save or send it.
  function change(op) {
    apply(state, op);
    if (!shared) {
      setStatus(put(KEY_LOCAL, state) ? 'Saved in this browser only · ' + clock() : 'Could not save in this browser. Export to keep the board.', true);
      return;
    }
    // Typing produces many text changes for one note: keep only the latest unsent one.
    var last = queue[queue.length - 1];
    if (!sending && last && op.t === 'note.set' && last.t === 'note.set' && last.id === op.id &&
        Object.keys(op).join() === Object.keys(last).join()) queue[queue.length - 1] = op;
    else if (!sending && last && op.t === 'col.set' && last.t === 'col.set' && last.id === op.id) queue[queue.length - 1] = op;
    else queue.push(op);
    put(KEY_QUEUE, queue);
    setStatus('Saving…');
    scheduleFlush();
  }

  // ---------- shared mode: talk to the backend ----------
  var flushTimer = null;
  function scheduleFlush(delay) {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, delay == null ? 700 : delay);
  }
  function author() {
    var name = get('resoul-author');
    if (!name) {
      name = (prompt('Your name. It is recorded with each change you make to the boards.') || '').trim().slice(0, 120);
      if (name) put('resoul-author', name);
    }
    return name || 'unknown';
  }
  function adopt(res) {
    // Server state, plus anything here that the server has not confirmed yet.
    version = res.version;
    var next = clean(res.state);
    put(KEY_CACHE, { version: version, state: next });
    queue.forEach(function (op) { apply(next, op); });
    var changed = JSON.stringify(next) !== JSON.stringify(state);
    state = next;
    if (changed) render();
  }
  function flush() {
    if (sending || !queue.length) return;
    sending = true;
    var batch = queue.slice();
    fetch(endpoint, { method: 'POST', body: JSON.stringify({ board: cfg.id, author: author(), code: get('resoul-code') || '', ops: batch }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        sending = false;
        if (!res.ok && res.error === 'code') {
          var code = prompt('This board needs an edit code. Ask the session facilitator.');
          if (code) { put('resoul-code', code.trim()); scheduleFlush(0); }
          else setStatus('Not recorded: edit code needed. Reload to try again.', true);
          return;
        }
        if (!res.ok) throw new Error(res.error || 'refused');
        queue = queue.slice(batch.length);
        put(KEY_QUEUE, queue);
        adopt(res);
        if (queue.length) scheduleFlush(0);
        else setStatus('All changes recorded · ' + clock());
      })
      .catch(function () {
        sending = false;
        setStatus('Not recorded yet (' + queue.length + ' change' + (queue.length === 1 ? '' : 's') + ' waiting). Retrying…', true);
        scheduleFlush(5000);
      });
  }
  function pull(first) {
    if (sending || queue.length || document.hidden) return;
    fetch(endpoint + '?board=' + encodeURIComponent(cfg.id))
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.error);
        if (sending || queue.length) return;  // a change was made meanwhile; its reply will carry the state
        if (first || res.version !== version) adopt(res);
        if (first) { setStatus('Shared board · every change is recorded'); offerUpload(); }
      })
      .catch(function () {
        if (first) setStatus('Could not reach the shared board. Showing the last copy from this browser.', true);
      });
  }
  // Notes made in this browser before shared saving existed: offer to add them.
  function offerUpload() {
    var local = get(KEY_LOCAL);
    if (!local || get(KEY_LOCAL + '-uploaded')) return;
    local = clean(local);
    if (!local.notes.length && !local.cols.length) return;
    put(KEY_LOCAL + '-uploaded', true);
    if (!confirm('This browser holds ' + local.notes.length + ' note(s) made before the board was shared. Add them to the shared board?')) return;
    local.cols.forEach(function (c) { change({ t: 'col.add', col: c }); });
    local.notes.forEach(function (n) { change({ t: 'note.add', note: n }); });
    render();
  }

  // ---------- drawing ----------
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  // Plain-text editing: typed or pasted text is stored as text, never as HTML.
  function editable(node, label, onChange) {
    node.contentEditable = 'true';
    node.spellcheck = true;
    node.setAttribute('role', 'textbox');
    node.setAttribute('aria-label', label);
    node.addEventListener('input', function () { onChange(node.innerText.replace(/\n+$/, '')); });
    node.addEventListener('paste', function (e) {
      e.preventDefault();
      document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text'));
    });
  }
  function cols() { return cfg.colsEditable ? state.cols : fixedCols; }
  function busy() {
    var a = document.activeElement;
    return dragging || (a && a.isContentEditable && canvas.contains(a));
  }

  function render() {
    // Redrawing under someone who is typing or dragging would lose their place.
    if (busy()) { renderPending = true; return; }
    renderPending = false;
    var list = cols();
    canvas.textContent = '';
    canvas.style.gridTemplateColumns = '260px ' + (list.length ? list.map(function () { return '230px'; }).join(' ') : '340px');
    canvas.appendChild(el('div', 'board-corner'));

    list.forEach(function (col, i) {
      var head = el('div', 'board-col-head ed-head');
      head.dataset.col = col.id;
      if (cfg.colsEditable) {
        head.appendChild(el('span', 'ed-num', (cfg.colPrefix || '') + (i + 1)));
        var name = el('span', 'ed-name', col.name);
        name.dataset.placeholder = 'Name';
        editable(name, 'Column name', function (v) { change({ t: 'col.set', id: col.id, name: v }); });
        head.appendChild(name);
        var del = el('button', 'ed-x', '×');
        del.type = 'button';
        del.setAttribute('aria-label', 'Delete column ' + (i + 1));
        del.addEventListener('click', function () {
          var count = state.notes.filter(function (n) { return n.col === col.id; }).length;
          if (!confirm('Delete this column' + (count ? ' and its ' + count + ' note(s)' : '') + '?')) return;
          change({ t: 'col.del', id: col.id }); render();
        });
        head.appendChild(del);
      } else {
        head.textContent = col.name;
      }
      canvas.appendChild(head);
    });
    if (!list.length) canvas.appendChild(el('div', 'ed-empty', 'No columns yet. Use the "+" button in the toolbar to add the first one.'));

    rows.forEach(function (row, r) {
      var rh = el('div', 'board-row-head');
      if (cfg.numberRows && r < (cfg.rows || []).length) rh.appendChild(el('span', 'row-num', String(r + 1)));
      rh.appendChild(document.createTextNode(row.title));
      if (row.text) rh.appendChild(el('small', null, row.text));
      canvas.appendChild(rh);
      list.forEach(function (col) {
        var cell = el('div', 'board-cell ed-cell');
        cell.dataset.col = col.id;
        cell.dataset.row = row.id;
        locked.concat(state.notes).filter(function (n) { return n.col === col.id && n.row === row.id; }).forEach(function (n) {
          cell.appendChild(noteEl(n));
        });
        var add = el('button', 'ed-add-note', '+ Note');
        add.type = 'button';
        add.addEventListener('click', function () {
          var n = { id: uid(), col: col.id, row: row.id, text: '', colour: COLOURS[0] };
          change({ t: 'note.add', note: n });
          var node = noteEl(n);
          cell.insertBefore(node, add);
          node.querySelector('.ed-text').focus();
          resized();
        });
        cell.appendChild(add);
        canvas.appendChild(cell);
      });
      if (!list.length) canvas.appendChild(el('div', 'board-cell'));
    });
    if (cfg.markMonths) markMonths();
    resized();
  }

  function markMonths() {
    var d = new Date();
    var ym = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    canvas.querySelectorAll('[data-col]').forEach(function (node) {
      var m = node.dataset.col;
      if (m === ym) node.classList.add('is-now');
      else if (m < ym && node.classList.contains('board-cell')) node.classList.add('is-past');
    });
  }

  function noteEl(n) {
    if (n.locked) {
      var fixed = el('div', 'note note--fixed');
      var parts = String(n.text).split('\n');
      fixed.appendChild(el('strong', null, parts[0]));
      if (parts[1]) fixed.appendChild(el('span', 'note-date', parts.slice(1).join(' ')));
      fixed.title = 'Set by the call; cannot be changed here';
      return fixed;
    }
    var node = el('div', 'note ed-note ed-note--' + n.colour);
    var bar = el('div', 'ed-grip');
    bar.title = 'Drag to move';
    var tint = el('button', 'ed-x', '●');
    tint.type = 'button';
    tint.setAttribute('aria-label', 'Change colour');
    tint.addEventListener('click', function () {
      var next = COLOURS[(COLOURS.indexOf(n.colour) + 1) % COLOURS.length];
      node.classList.remove('ed-note--' + n.colour);
      change({ t: 'note.set', id: n.id, colour: next });
      n.colour = next;
      node.classList.add('ed-note--' + next);
    });
    var del = el('button', 'ed-x', '×');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete note');
    del.addEventListener('click', function () {
      change({ t: 'note.del', id: n.id });
      node.remove(); resized();
    });
    bar.appendChild(tint);
    bar.appendChild(del);
    var text = el('div', 'ed-text', n.text);
    text.dataset.placeholder = 'Type here';
    editable(text, 'Note', function (v) { n.text = v; change({ t: 'note.set', id: n.id, text: v }); });
    node.appendChild(bar);
    node.appendChild(text);

    // Drag by the top bar; drop on any cell.
    bar.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      dragging = true;
      var scale = canvas.getBoundingClientRect().width / canvas.offsetWidth || 1;
      var sx = e.clientX, sy = e.clientY;
      node.classList.add('is-moving');
      function move(ev) {
        node.style.transform = 'translate(' + (ev.clientX - sx) / scale + 'px,' + (ev.clientY - sy) / scale + 'px)';
      }
      function up(ev) {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        bar.removeEventListener('pointercancel', up);
        dragging = false;
        node.classList.remove('is-moving');
        node.style.transform = '';
        node.style.visibility = 'hidden';
        var under = document.elementFromPoint(ev.clientX, ev.clientY);
        node.style.visibility = '';
        var cell = under && under.closest('.ed-cell');
        if (ev.type === 'pointerup' && cell && (cell.dataset.col !== n.col || cell.dataset.row !== n.row)) {
          change({ t: 'note.set', id: n.id, col: cell.dataset.col, row: cell.dataset.row });
          n.col = cell.dataset.col; n.row = cell.dataset.row;
          cell.insertBefore(node, cell.querySelector('.ed-add-note'));
          resized();
        }
        if (renderPending) render();
      }
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
    return node;
  }

  function resized() { board.dispatchEvent(new CustomEvent('board:resize')); }
  canvas.addEventListener('focusout', function () {
    setTimeout(function () { if (renderPending) render(); }, 0);
  });

  // ---------- toolbar ----------
  var addCol = document.getElementById('ed-add-col');
  if (addCol) addCol.addEventListener('click', function () {
    change({ t: 'col.add', col: { id: uid(), name: '' } });
    render();
    var names = canvas.querySelectorAll('.ed-name');
    if (names.length) names[names.length - 1].focus();
  });
  document.getElementById('ed-export').addEventListener('click', function () {
    var out = cfg.colsEditable ? state : { notes: locked.concat(state.notes) };
    var blob = new Blob([JSON.stringify(out, null, 2) + '\n'], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = cfg.id + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  var file = document.getElementById('ed-file');
  var importBtn = document.getElementById('ed-import');
  var resetBtn = document.getElementById('ed-reset');
  if (shared) {
    // The shared board is the record; replacing or wiping it wholesale is not offered.
    importBtn.hidden = true;
    resetBtn.hidden = true;
  } else {
    importBtn.addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files[0];
      if (!f) return;
      f.text().then(function (t) {
        var next = clean(JSON.parse(t));
        if (!confirm('Replace the board in this browser with the imported file?')) return;
        state = next; put(KEY_LOCAL, state); render();
      }).catch(function () { setStatus('That file could not be read as a board export.', true); });
      file.value = '';
    });
    resetBtn.addEventListener('click', function () {
      if (!confirm('Discard the changes in this browser and go back to the published board?')) return;
      try { localStorage.removeItem(KEY_LOCAL); } catch (e) { /* nothing stored */ }
      state = clean(cfg.published);
      setStatus('Saved in this browser only');
      render();
    });
  }

  // ---------- start ----------
  // The first version of the work package board used another key and shape.
  if (cfg.id === 'workpackages' && !get(KEY_LOCAL)) {
    var old = get('resoul-workpackages-v1');
    if (old && Array.isArray(old.wps)) {
      put(KEY_LOCAL, {
        cols: old.wps,
        notes: (old.notes || []).map(function (n) { return { id: n.id, col: n.wp, row: n.row, text: n.text }; })
      });
    }
  }

  if (shared) {
    var cache = get(KEY_CACHE);
    queue = get(KEY_QUEUE) || [];
    state = clean(cache ? cache.state : cfg.published);
    version = cache ? cache.version : 0;
    queue.forEach(function (op) { apply(state, op); });
    setStatus('Loading the shared board…');
    render();
    if (queue.length) scheduleFlush(0); else pull(true);
    setInterval(pull, POLL_MS);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); });
    window.addEventListener('beforeunload', function (e) { if (queue.length) { e.preventDefault(); e.returnValue = ''; } });
  } else {
    state = clean(get(KEY_LOCAL) || cfg.published);
    setStatus('Saved in this browser only · not shared', true);
    render();
  }
})();

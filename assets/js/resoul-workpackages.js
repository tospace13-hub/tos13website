// Editable work package board (/resoul/workpackages/).
// State lives in this browser's localStorage. "Export" downloads it as JSON;
// committing that file as _data/resoul/workpackages.json publishes it for everyone.
(function () {
  'use strict';

  var KEY = 'resoul-workpackages-v1';
  var board = document.getElementById('wp-board');
  if (!board) return;
  var canvas = board.querySelector('.board-canvas');
  var status = document.getElementById('wp-status');
  var rows = JSON.parse(document.getElementById('wp-rows').textContent);
  rows = rows.concat([{ id: 'other', title: 'Other', text: 'Anything that does not belong to one of the four items.' }]);
  var published = clean(JSON.parse(document.getElementById('wp-published').textContent));
  var state = load();

  function clean(d) {
    d = d && typeof d === 'object' ? d : {};
    return {
      wps: (Array.isArray(d.wps) ? d.wps : []).map(function (w) { return { id: String(w.id), name: String(w.name || '') }; }),
      notes: (Array.isArray(d.notes) ? d.notes : []).map(function (n) {
        return { id: String(n.id), wp: String(n.wp), row: String(n.row), text: String(n.text || '') };
      })
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return clean(JSON.parse(raw));
    } catch (e) { /* fall through to the published board */ }
    return clean(JSON.parse(JSON.stringify(published)));
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      status.textContent = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.';
    } catch (e) {
      status.textContent = 'Could not save in this browser. Export the board to keep it.';
    }
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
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

  function render() {
    canvas.textContent = '';
    canvas.style.gridTemplateColumns = '280px ' + state.wps.map(function () { return '220px'; }).join(' ') + (state.wps.length ? '' : ' 320px');

    canvas.appendChild(el('div', 'board-corner'));
    state.wps.forEach(function (wp, i) {
      var head = el('div', 'board-col-head wp-head');
      var name = el('span', 'wp-name', wp.name);
      name.dataset.placeholder = 'Name this work package';
      editable(name, 'Work package name', function (v) { wp.name = v; save(); });
      var del = el('button', 'wp-x', '×');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete work package ' + (i + 1));
      del.addEventListener('click', function () {
        var count = state.notes.filter(function (n) { return n.wp === wp.id; }).length;
        if (!confirm('Delete this work package' + (count ? ' and its ' + count + ' note(s)' : '') + '?')) return;
        state.wps = state.wps.filter(function (w) { return w.id !== wp.id; });
        state.notes = state.notes.filter(function (n) { return n.wp !== wp.id; });
        save(); render();
      });
      head.appendChild(el('span', 'wp-num', 'WP' + (i + 1)));
      head.appendChild(name);
      head.appendChild(del);
      canvas.appendChild(head);
    });
    if (!state.wps.length) canvas.appendChild(el('div', 'wp-empty', 'No work packages yet. Use "+ Work package" to add the first column.'));

    rows.forEach(function (row, r) {
      var rh = el('div', 'board-row-head');
      if (row.id !== 'other') rh.appendChild(el('span', 'row-num', String(r + 1)));
      rh.appendChild(document.createTextNode(row.title));
      rh.appendChild(el('small', null, row.text));
      canvas.appendChild(rh);
      state.wps.forEach(function (wp) {
        var cell = el('div', 'board-cell wp-cell');
        cell.dataset.wp = wp.id;
        cell.dataset.row = row.id;
        state.notes.filter(function (n) { return n.wp === wp.id && n.row === row.id; }).forEach(function (n) {
          cell.appendChild(noteEl(n));
        });
        var add = el('button', 'wp-add-note', '+ Note');
        add.type = 'button';
        add.addEventListener('click', function () {
          var n = { id: uid(), wp: wp.id, row: row.id, text: '' };
          state.notes.push(n);
          save();
          var node = noteEl(n);
          cell.insertBefore(node, add);
          node.querySelector('.wp-text').focus();
          resized();
        });
        cell.appendChild(add);
        canvas.appendChild(cell);
      });
      if (!state.wps.length) canvas.appendChild(el('div', 'board-cell'));
    });
    resized();
  }

  function noteEl(n) {
    var node = el('div', 'note wp-note');
    node.dataset.id = n.id;
    var bar = el('div', 'wp-grip');
    bar.title = 'Drag to move';
    var del = el('button', 'wp-x', '×');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete note');
    del.addEventListener('click', function () {
      state.notes = state.notes.filter(function (m) { return m.id !== n.id; });
      save(); node.remove(); resized();
    });
    bar.appendChild(del);
    var text = el('div', 'wp-text', n.text);
    text.dataset.placeholder = 'Type here';
    editable(text, 'Note', function (v) { n.text = v; save(); });
    node.appendChild(bar);
    node.appendChild(text);

    // Drag by the top bar; drop on any cell.
    bar.addEventListener('pointerdown', function (e) {
      if (e.target === del) return;
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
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
        node.classList.remove('is-moving');
        node.style.transform = '';
        node.style.visibility = 'hidden';
        var under = document.elementFromPoint(ev.clientX, ev.clientY);
        node.style.visibility = '';
        var cell = under && under.closest('.wp-cell');
        if (ev.type === 'pointerup' && cell && (cell.dataset.wp !== n.wp || cell.dataset.row !== n.row)) {
          n.wp = cell.dataset.wp; n.row = cell.dataset.row;
          cell.insertBefore(node, cell.querySelector('.wp-add-note'));
          save(); resized();
        }
      }
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
    return node;
  }

  function resized() { board.dispatchEvent(new CustomEvent('board:resize')); }

  document.getElementById('wp-add').addEventListener('click', function () {
    state.wps.push({ id: uid(), name: '' });
    save(); render();
    var names = canvas.querySelectorAll('.wp-name');
    names[names.length - 1].focus();
  });
  document.getElementById('wp-export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(state, null, 2) + '\n'], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'workpackages.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  var file = document.getElementById('wp-file');
  document.getElementById('wp-import').addEventListener('click', function () { file.click(); });
  file.addEventListener('change', function () {
    var f = file.files[0];
    if (!f) return;
    f.text().then(function (t) {
      var next = clean(JSON.parse(t));
      if (!confirm('Replace the board in this browser with the imported file?')) return;
      state = next; save(); render();
    }).catch(function () { status.textContent = 'That file could not be read as a board export.'; });
    file.value = '';
  });
  document.getElementById('wp-reset').addEventListener('click', function () {
    if (!confirm('Discard the changes in this browser and go back to the published board?')) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    state = clean(JSON.parse(JSON.stringify(published)));
    status.textContent = '';
    render();
  });

  render();
})();

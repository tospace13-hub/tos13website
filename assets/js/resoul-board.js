// Pan and zoom for the ReSoul boards (/resoul/roadmap/, /resoul/requirements/).
// The board itself is plain HTML built by Jekyll from _data/resoul/*.yml; this
// script only moves it. Without the script the board scrolls normally.
(function () {
  'use strict';

  document.querySelectorAll('[data-board]').forEach(function (board) {
    var view = board.querySelector('.board-viewport');
    var canvas = board.querySelector('.board-canvas');
    if (!view || !canvas) return;

    var MIN = 0.3, MAX = 2;
    var s = 1, x = 0, y = 0;
    view.scrollTop = view.scrollLeft = 0;
    board.classList.add('is-live');

    function apply() {
      // Keep at least part of the board in view.
      var w = canvas.offsetWidth * s, h = canvas.offsetHeight * s;
      var vw = view.clientWidth, vh = view.clientHeight;
      x = Math.min(vw - 80, Math.max(80 - w, x));
      y = Math.min(vh - 80, Math.max(80 - h, y));
      canvas.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    }

    function zoomAt(factor, cx, cy) {
      var next = Math.min(MAX, Math.max(MIN, s * factor));
      x = cx - (cx - x) * (next / s);
      y = cy - (cy - y) * (next / s);
      s = next;
      apply();
    }

    function fit() {
      // Fit the width, but never so small that the notes are unreadable;
      // then size the viewport to the board so no empty space is left.
      s = Math.min(1, Math.max(0.55, view.clientWidth / canvas.offsetWidth));
      view.style.height = Math.min(canvas.offsetHeight * s, window.innerHeight * 0.7) + 'px';
      x = Math.max(0, (view.clientWidth - canvas.offsetWidth * s) / 2);
      y = 0;
      // On the roadmap, start with the current month in view.
      var now = canvas.querySelector('.board-col-head.is-now');
      if (now && canvas.offsetWidth * s > view.clientWidth) {
        x = Math.min(0, view.clientWidth / 2 - (now.offsetLeft + now.offsetWidth / 2) * s);
      }
      apply();
    }

    // Mark the current month and dim past ones (roadmap only).
    var d = new Date();
    var ym = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    canvas.querySelectorAll('[data-month]').forEach(function (el) {
      var m = el.getAttribute('data-month');
      if (m === ym) el.classList.add('is-now');
      else if (m < ym && el.classList.contains('board-cell')) el.classList.add('is-past');
    });

    // Drag with mouse, pen or one finger; pinch with two.
    var pointers = new Map();
    var pinch = 0;
    function dist() {
      var p = Array.from(pointers.values());
      return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
    view.addEventListener('pointerdown', function (e) {
      if (e.target.closest('a, button, [contenteditable], .wp-note')) return;
      view.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) pinch = dist();
      view.classList.add('is-dragging');
    });
    view.addEventListener('pointermove', function (e) {
      var p = pointers.get(e.pointerId);
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pointers.size === 1) {
        x += dx; y += dy; apply();
      } else if (pointers.size === 2 && pinch) {
        var r = view.getBoundingClientRect();
        var pts = Array.from(pointers.values());
        var now = dist();
        zoomAt(now / pinch, (pts[0].x + pts[1].x) / 2 - r.left, (pts[0].y + pts[1].y) / 2 - r.top);
        pinch = now;
      }
    });
    function release(e) {
      pointers.delete(e.pointerId);
      pinch = 0;
      if (!pointers.size) view.classList.remove('is-dragging');
    }
    view.addEventListener('pointerup', release);
    view.addEventListener('pointercancel', release);

    // Wheel: pinch gesture or Ctrl/Cmd + wheel zooms, plain wheel pans.
    view.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        var r = view.getBoundingClientRect();
        zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      } else {
        x -= e.deltaX; y -= e.deltaY; apply();
      }
    }, { passive: false });

    view.addEventListener('keydown', function (e) {
      if (e.target !== view) return;  // typing in a note must not move the board
      var step = 60;
      if (e.key === 'ArrowLeft') x += step;
      else if (e.key === 'ArrowRight') x -= step;
      else if (e.key === 'ArrowUp') y += step;
      else if (e.key === 'ArrowDown') y -= step;
      else if (e.key === '+' || e.key === '=') return zoomAt(1.2, view.clientWidth / 2, view.clientHeight / 2);
      else if (e.key === '-') return zoomAt(1 / 1.2, view.clientWidth / 2, view.clientHeight / 2);
      else if (e.key === '0') return fit();
      else return;
      e.preventDefault();
      apply();
    });

    board.querySelectorAll('[data-zoom]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.getAttribute('data-zoom');
        if (kind === 'fit') return fit();
        zoomAt(kind === 'in' ? 1.25 : 0.8, view.clientWidth / 2, view.clientHeight / 2);
      });
    });

    // Content changed (work package board): keep the position, refresh the height.
    board.addEventListener('board:resize', function () {
      view.style.height = Math.min(canvas.offsetHeight * s, window.innerHeight * 0.7) + 'px';
      apply();
    });
    window.addEventListener('resize', fit);
    fit();
  });
})();

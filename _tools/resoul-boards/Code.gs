/**
 * ReSoul co-design boards backend (Google Apps Script web app).
 *
 * Stores the boards at https://space13.to/resoul/ in the spreadsheet this
 * script is attached to:
 *   - tab "Boards": one row per board with its current state;
 *   - tab "Log": one row per change (time, board, version, author, change),
 *     never overwritten, so every update stays on record.
 * Setup steps are in README.md next to this file.
 */

const BOARDS = ['roadmap', 'requirements', 'workpackages', 'partners'];
const COLOURS = ['yellow', 'white', 'mint', 'lilac'];
const MAX_TEXT = 2000;
const MAX_NAME = 120;
const MAX_NOTES = 1000;
const MAX_COLS = 40;
const MAX_OPS = 200;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

const BOARDS_SHEET = 'Boards';
const BOARDS_COLUMNS = ['board', 'version', 'updated_at', 'state'];
const LOG_SHEET = 'Log';
const LOG_COLUMNS = ['at', 'board', 'version', 'author', 'change', 'detail'];

function doGet(e) {
  const board = e && e.parameter && e.parameter.board;
  if (!board) return reply_({ ok: true, service: 'ReSoul boards' });
  if (BOARDS.indexOf(board) < 0) return reply_({ ok: false, error: 'unknown-board' });
  const stored = read_(board);
  return reply_({ ok: true, board: board, version: stored.version, state: stored.state });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ ok: false, error: 'bad-request' });
  }
  const board = String(body.board || '');
  if (BOARDS.indexOf(board) < 0) return reply_({ ok: false, error: 'unknown-board' });

  // Optional: set the script property EDIT_CODE to require a code for changes.
  const code = PropertiesService.getScriptProperties().getProperty('EDIT_CODE');
  if (code && String(body.code || '') !== code) return reply_({ ok: false, error: 'code' });

  const ops = Array.isArray(body.ops) ? body.ops.slice(0, MAX_OPS) : [];
  const author = text_(body.author, MAX_NAME) || 'unknown';

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const stored = read_(board);
    const now = new Date();
    const log = sheet_(LOG_SHEET, LOG_COLUMNS);
    ops.forEach(function (op) {
      const applied = apply_(stored.state, op);
      if (!applied) return;
      stored.version += 1;
      log.appendRow([now, board, stored.version, author, applied.t, JSON.stringify(applied)]);
    });
    write_(board, stored, now);
    return reply_({ ok: true, board: board, version: stored.version, state: stored.state });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Applies one change to a board state. Returns the cleaned change that was
 * applied (this is what goes in the log), or null when it was not valid.
 */
function apply_(state, op) {
  if (!op || typeof op !== 'object') return null;
  const find = function (list, id) {
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };
  const id = function (v) { return typeof v === 'string' && ID_PATTERN.test(v) ? v : null; };

  if (op.t === 'note.add') {
    const n = op.note || {};
    const nid = id(n.id), col = id(n.col), row = id(n.row);
    if (!nid || !col || !row || find(state.notes, nid) || state.notes.length >= MAX_NOTES) return null;
    const note = { id: nid, col: col, row: row, text: text_(n.text, MAX_TEXT), colour: colour_(n.colour) };
    state.notes.push(note);
    return { t: 'note.add', note: note };
  }
  if (op.t === 'note.set') {
    const note = find(state.notes, String(op.id));
    if (!note) return null;
    const out = { t: 'note.set', id: note.id };
    if (typeof op.text === 'string') out.text = note.text = text_(op.text, MAX_TEXT);
    if (id(op.col)) out.col = note.col = id(op.col);
    if (id(op.row)) out.row = note.row = id(op.row);
    if (typeof op.colour === 'string') out.colour = note.colour = colour_(op.colour);
    return out;
  }
  if (op.t === 'note.del') {
    const note = find(state.notes, String(op.id));
    if (!note) return null;
    state.notes = state.notes.filter(function (n) { return n !== note; });
    return { t: 'note.del', id: note.id, text: note.text };
  }
  if (op.t === 'col.add') {
    const c = op.col || {};
    const cid = id(c.id);
    if (!cid || find(state.cols, cid) || state.cols.length >= MAX_COLS) return null;
    const col = { id: cid, name: text_(c.name, MAX_NAME) };
    state.cols.push(col);
    return { t: 'col.add', col: col };
  }
  if (op.t === 'col.set') {
    const col = find(state.cols, String(op.id));
    if (!col) return null;
    col.name = text_(op.name, MAX_NAME);
    return { t: 'col.set', id: col.id, name: col.name };
  }
  if (op.t === 'col.del') {
    const col = find(state.cols, String(op.id));
    if (!col) return null;
    const removed = state.notes.filter(function (n) { return n.col === col.id; });
    state.cols = state.cols.filter(function (c) { return c !== col; });
    state.notes = state.notes.filter(function (n) { return n.col !== col.id; });
    return { t: 'col.del', id: col.id, name: col.name, notes: removed };
  }
  return null;
}

function text_(value, max) {
  return String(value == null ? '' : value).slice(0, max);
}

function colour_(value) {
  return COLOURS.indexOf(value) >= 0 ? value : COLOURS[0];
}

function sheet_(name, columns) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
    sheet.appendRow(columns);
  }
  return sheet;
}

function rowOf_(sheet, board) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const names = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < names.length; i++) if (names[i][0] === board) return i + 2;
  return 0;
}

function read_(board) {
  const sheet = sheet_(BOARDS_SHEET, BOARDS_COLUMNS);
  const row = rowOf_(sheet, board);
  if (!row) return { version: 0, state: { cols: [], notes: [] } };
  const values = sheet.getRange(row, 1, 1, BOARDS_COLUMNS.length).getValues()[0];
  let state;
  try { state = JSON.parse(values[3]); } catch (err) { state = {}; }
  return {
    version: Number(values[1]) || 0,
    state: { cols: Array.isArray(state.cols) ? state.cols : [], notes: Array.isArray(state.notes) ? state.notes : [] },
  };
}

function write_(board, stored, now) {
  const sheet = sheet_(BOARDS_SHEET, BOARDS_COLUMNS);
  const values = [[board, stored.version, now, JSON.stringify(stored.state)]];
  const row = rowOf_(sheet, board);
  if (row) sheet.getRange(row, 1, 1, BOARDS_COLUMNS.length).setValues(values);
  else sheet.appendRow(values[0]);
}

function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

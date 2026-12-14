# ReSoul boards backend

The four co-design boards at `/resoul/` (roadmap, requirements, work packages,
partners) store their content through a Google Apps Script web app, `Code.gs`
in this folder. It keeps the boards in a Google Sheet:

- tab **Boards**: one row per board with its current content;
- tab **Log**: one row per change, with time, board, author and what changed.
  Rows are only ever added, so every update stays on record.

Several people can edit at the same time. Each browser sends its changes as
they are made and fetches other people's changes every 8 seconds.

Until the web app URL is set in `_config.yml`, the boards work per browser
only and say so in their toolbar.

## Set up

1. Create a new Google Sheet in the project's Drive (any name, for example
   "ReSoul boards"). Choose **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with this folder's `Code.gs` and save.
3. Choose **Deploy → New deployment**, type **Web app**,
   *Execute as*: **Me**, *Who has access*: **Anyone**. Approve the permission
   Google asks for (the sheet).
4. Copy the web app URL (ends in `/exec`) into `_config.yml` as
   `resoul_boards_endpoint` and merge to `main`.

Opening that URL in a browser should show `{"ok":true,"service":"ReSoul boards"}`.

To change the script later, edit it, then **Deploy → Manage deployments →
Edit → Version: New version**. That keeps the same URL.

## Who can edit

Anyone who has the page address can edit. To restrict editing, set a script
property: **Project Settings → Script properties → Add**, name `EDIT_CODE`,
value a code of your choice. The boards then ask each person for the code
once. Reading stays open.

The first time someone edits, the board asks for their name; it is stored in
their browser and written to the Log with each change.

## Reading the record

Open the sheet's **Log** tab. `change` is one of `note.add`, `note.set`
(text, position or colour), `note.del`, `col.add`, `col.set`, `col.del`;
`detail` holds the change itself. Deleted notes keep their text in the log.

## Limits

- Two people typing in the same note at once: the last one to stop wins.
- Google limits consumer accounts to about 90 minutes of script run time a
  day. Seven people in a session of a few hours stays within that; a much
  larger group may not.
- Fixed notes (the two call dates on the roadmap) come from
  `_data/resoul/boards/roadmap.json` and cannot be edited on the board.

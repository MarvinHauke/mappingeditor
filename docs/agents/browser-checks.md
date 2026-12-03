# Browser checks

How to drive the editor in a browser check: the `claude-in-chrome` tools against the dev server
(`npm run dev` in `editor/`, http://localhost:5173; Vite
takes 5174 when 5173 is busy, so read the port from the `dev-server` pane). Only the architect runs browser checks: Claude in
Chrome is unavailable in code mode, which the builders and the reviewer run in.

## Open the page

- Use **`http://[::1]:5173/`** (or the pane's port) for checks. It is the same app with its own browser storage, so the
  user's A/B slots (IndexedDB, auto-restored on load) and their undo history on `localhost` stay
  untouched. Open a new tab for the check and close it at the end.
- The dev server reloads on a builder's save; a reload restores the slot from IndexedDB. Do an action
  and read its result in one script.
- MIDI: the page asks for Web MIDI on load. A MIDI permission prompt is the user's to answer.

## Load a file

The native file picker can't be driven, and the dev server refuses files outside `editor/` (403).
Serve `examples/` with a small CORS server on `127.0.0.1:8765` (a Python `SimpleHTTPRequestHandler`
that adds `Access-Control-Allow-Origin: *`, kept in the scratchpad), then in the page fetch the file,
wrap it in a `File`, put it into the hidden `input[type=file]` with a `DataTransfer` and dispatch
`change`. The input exists only while Selection → File is open. Never paste file bytes into a script:
a cut-short copy looks like an editor bug. Stop the server at the end.

## Measure, don't eyeball

Alignment and sizes are numbers: log `getBoundingClientRect()` edges of the elements you changed and
compare them. Check every changed page at 1024 px wide (`resize_window`) and with its longest real
text (a 12-character mapping name, the longest label in a field).

## Leave it clean

The check ends with the check origin's slots as they were: undo every edit, or clear the slot you
filled. Put back panels you folded or moved, and close your tab.

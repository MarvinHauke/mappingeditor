# Mark mode

A **mark** is a rectangle of fields, or whole rows, that you copy, paste, insert or clear at once, as on the NerdSEQ.

## Starting and ending a mark

- **Shift+M** starts a mark at the cursor; the arrow keys stretch it. **Shift+M** again copies it and ends.
- With the mouse: drag over fields, or click one and **Shift+click** another.
- A click on a row number marks that row; **Shift+click** or a drag on the numbers marks more.
- **Esc**, or a click beside the rows, ends the mark without copying.

A mark over all six fields of its rows is a row mark: comments and colours go along.

![A mark over rows 03 to 06, all six fields; the Selection panel shows one comment field per row and the actions](./images/mark-mode.jpg)

## What you can do with it

The buttons are under **Actions** in the Selection panel. Without a mark they act on the cursor row.

| Action | Keys | What happens |
| --- | --- | --- |
| Copy | Ctrl/⌘+C | Copies the mark. The copy stays when you switch slots. |
| Paste | Ctrl/⌘+V | Writes the copy over, from the cursor's row. The fields keep their columns. |
| Insert | Ctrl/⌘+Shift+V | Puts the copied rows in as whole rows; the rows below move down, and fields that name a row follow. |
| Clear | Delete or Backspace | Empties the mark and copies it. No row moves. |
| Move Up, Move Down | (buttons) | Moves the rows one row. |
| Colour | (swatches) | Colours the rows. |

A paste that runs past the last row is refused, and so is an insert that would push rows in use off the end. If another row reads a row you cleared, the editor tells you; check it by hand.

**+** and **-** or **Shift+arrows** on a mark of several fields change only the extras. Each of these actions is one [Undo](./slots-undo-history.md) step.

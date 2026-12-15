# Slots, undo and history

## Two slots

The header has two slots, **1** and **2**, each with its own mapping and its own history. Click a slot, or press **1** or **2**, to switch.

The editor keeps both in your browser: a change is saved about a second later, and both are there after a reload. Nothing is uploaded.

## Lock

Press the number of the slot you are in again, or click the padlock, to lock it. A locked slot has a dashed orange frame round the table. You can read, mark and copy, but nothing changes until you unlock it.

## Reset

**File → Reset slot** empties the slot: all rows, variables, comments and colours. Press it twice. It cannot be undone.

## Undo and history

**Undo** and **Redo** are in the header (**Ctrl/⌘+Z**, **Ctrl/⌘+Shift+Z**). The **History** tab on the right lists the changes of the slot.

- Click an entry to go back to that step. Later steps are struck through and can be redone; a new change drops them.
- The rows the step changed are marked in the table.
- Messages that need you, such as a file that could not be read, appear here too. **×** clears them; the download button saves the history as a file.

![The History tab: an import, two colour changes, the last one undone and struck through](./images/slots-undo-history.jpg)

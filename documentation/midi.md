# MIDI

MIDI in the editor needs a browser with Web MIDI, such as Chrome or Edge, and your permission when the browser asks. The editor only listens.

## The monitor

The **Connections** tab on the left shows what arrives, one line per input, channel, message type and number. A new value changes its line in place.

- The drop-down picks one input or all of them.
- The letter buttons filter by type: **N** note, **C** CC, **R** NRPN, **P** pitchbend, **A** aftertouch, **G** program change.
- **F** (Follow) highlights the latest line and lights its rows in the table.
- **Clear** empties the list.
- Each line names the mapping rows whose source listens to that message. Click a row number to jump there. The editor does not know which NerdSEQ port a message would arrive on, so a row on any port with the same channel counts.

<!-- shot: the Connections tab with a few lines, one naming a row -->

## MIDI learn

A MIDI note, MIDI CC or NRPN source, and a MIDI CC destination (MCON), can learn their values.

1. Set the function to **LRN**.
2. In the **Selection** panel, pick the MIDI interface (TRS, USB Host or USB Device).
3. Press **Start Learning** and send the message within 10 seconds.

The editor writes the channel into the row, and the note (when the extra is set), controller or NRPN number. **Settings → MIDI Learn auto-advance** starts the next row on LRN by itself.

**LRN** on a MIDI CC destination is only the editor's: the NerdSEQ has no learn there, so learn it or change it before you save the `.MAP`.

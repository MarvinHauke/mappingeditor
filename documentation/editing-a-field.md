# Editing a field

Click a field, or press **Enter** on it. What opens depends on the field. A locked slot shows the lists but refuses changes.

## The field picker

Bases, functions and many extras are picked from a list, like the Mapping Selector on the NerdSEQ.

- Type to filter the list. Long lists are folded into ranges; **→** opens a range and **←** folds the open range you are in.
- `----` is the first entry and empties the field.
- **Enter** (or a click) sets the entry and goes on: base, then function, then extra.
- **Shift+Tab** goes back one field, and so does **←** outside a range with an empty filter. **Esc** closes and keeps the old value.

Changing the base empties the function and the extra. Changing the function keeps the extra.

<!-- shot: the field picker on a destination function, with a few letters typed in the filter -->

## Numbers

A number extra opens a box. Type it in decimal; the box shows what the cell will show. **Set** or **Enter** writes it, **SRC** (where the box has it) takes the value from the variable or row instead of a number, **Clear** empties it.

## Two values

I2C (address and port) and a MIDI CC source (controller and value) have two boxes side by side. A MIDI CC source is either **Level** (it follows the controller) or **Event** (it acts on one value); **Ctrl/⌘+Shift+↑ ↓** switches.

## CALC and SKIP operands

These open two columns, **A** and **B**, each grouped as Variables, Rows, Nerd menu and Constants. Type to search all of them; **Tab** switches between A and B. The sentence under the columns says what the row will do.

## Without opening anything

- **Shift+↑ ↓** change the value under the cursor by 16, **Shift+← →** by 1; **+** and **-** by 1, **\*** and **_** by 16. On an extra with two values, **Shift+↑ ↓** change the first and **Shift+← →** the second, both by 1.
- **Shift+Backspace** empties the field and those after it.
- In the **Selection** panel, the **×** of a half, pressed twice, empties the whole half.
- **F1** opens XOR's manual at the field. What each value does is described there: [XOR's manual](https://xor.eu/manual/#mapping).

# The table

The table shows the 70 mapping rows the way the NerdSEQ draws them. Each row reads: row number, the source's three fields, the run mark, the destination's three fields. The three fields are the base, the function and the extra. What they do on the device is in [XOR's manual](https://xor.eu/manual/#mapping).

![Rows of TURING1: a blue and a green row, ! at rows with a warning, CALC and SKIP operands](./images/table.jpg)

## Reading a row

- `----` is an empty field.
- The run mark is `>`. It is `X` when a SKIP row above surely skips this row, which the editor can only tell when the SKIP compares two constants; point at it and the help line names that row.
- A constant in a CALC or SKIP extra is drawn inverted, so it cannot be taken for a row number.
- A `!` at the row number means the row has a warning; see [Checks](./help-checks-variables.md#checks).
- Row numbers are hexadecimal, `00` to `45`. **Settings → Row numbers** switches to decimal; the numbers inside the fields stay as the NerdSEQ draws them.

## Moving around

The cursor moves over the six fields of the rows.

- **Arrow keys** move by field and row. **Tab** and **Shift+Tab** jump between the source and the destination.
- **PageUp** and **PageDown** move 16 rows.
- **Ctrl/⌘+← →** (or **F6**) move between the left column, the table and the right column.

A click on a field opens it for [editing](./editing-a-field.md). A click on a row number marks the row; see [Mark mode](./mark-mode.md).

## Comments and colours

The **Selection** panel on the left shows the cursor row with the long names of its fields, its values, its warnings, a **Comment** box and eight background colours. Comments and colours are saved in JSON, not in the `.MAP`.

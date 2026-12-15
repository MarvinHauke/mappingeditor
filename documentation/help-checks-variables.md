# Help line, checks and variables

## Help line

The line at the bottom describes what is under the pointer, or else what has the focus. For a mapping field it says what the row half does and links to [XOR's manual](https://xor.eu/manual/#mapping); **F1** opens it too. The **?** button lists every [key](./keys.md).

## Variables

The **Variables** tab on the right shows the variables **A** to **P**.

- **Values:** what each holds (T/F, decimal, hex and a bar). Click a value to type the start value, 0 to 4095; it is saved in the `.MAP`.
- **Uses:** which rows write and which rows read each variable. Point at one to light those rows. A `!` marks a variable that is read but never written, or written but never read.

The editor does not run the mapping: it shows the start values.

![The Variables tab on Uses: the rows that write and read each variable, with a ! where something looks wrong](./images/help-checks-variables.jpg)

## Checks

The **Checks** tab lists what looks wrong, and updates after each change: variables read but never set, read before the row that sets them, or set but never read; several rows writing the same destination; a SKIP that always or never skips; rows that are never reached; a value pushed out of range by a row's offset. Many are hints, not errors.

- Click a check to jump to its row.
- Tick it to mark it as seen: it dims and moves to the bottom.

The **Selection** panel also shows the warnings of the cursor row.

# Import and export

## Importing

**File → Open file…** reads a `.MAP` or `.JSON` file from your computer. **File → Preset library…** offers the mappings that come with the editor. Both open the **Import** panel on the left, and the table shows the incoming rows dimmed. Nothing changes until you press a button.

- **Replace slot 1** (or 2) swaps the whole mapping: rows, variables, comments, colours and name. **Undo** brings the old one back.
- **Add rows instead** keeps your mapping and adds part of the file: choose the rows (**Start** to **to**), where they go (**Insert at**, or **First free row**), and whether **Row comments** and **Row colours** come along. The rows there are overwritten. The file's variables go into free letters.
- **Cancel** or **Esc** closes the panel.

A locked slot refuses both.

![The Import panel with TURING1.map chosen and Add rows instead open; the incoming rows are drawn dimmed in the table](./images/import-export.jpg)

## Exporting

The **File** menu saves the slot; the mapping's name in the header is the file name.

| Menu entry | What you get |
| --- | --- |
| Save as MAP | The file the NerdSEQ reads. No comments or colours. |
| Save as JSON | The mapping with comments, colours and description, to open here again. |
| Save as HTML | The mapping as a web page. |
| Save as Markdown | The mapping as a Markdown table. |
| Save as Markdown, device labels | The same table with the NerdSEQ's short labels. |

To use a mapping on the NerdSEQ, see [Getting started](./getting-started.md#save-it-and-take-it-to-the-nerdseq) and [XOR's manual](https://xor.eu/manual/#mapping).

# Getting started

The editor runs in your browser. [Open the editor](../){target="_self"}; there is nothing to install.

## Load a mapping

- **Your own file:** copy the `.MAP` file from the NerdSEQ's SD card to your computer. In the editor, choose **File → Open file…**, check the preview, then press **Replace slot 1**.
- **A preset:** choose **File → Preset library…**, pick one, then press **Replace slot 1**.

The Import panel shows the incoming rows dimmed in the table before anything changes. See [Import and export](./import-export.md).

## Change a field

Click a field in the table and pick a value from the list, or move the cursor there and press **Enter**. See [Editing a field](./editing-a-field.md). **Undo** in the header takes a change back.

![The editor with TURING1 loaded and the field picker open on an empty source base, filtered to CALC](./images/getting-started.jpg)

## Save it and take it to the NerdSEQ

1. Type a name for the mapping in the header. It becomes the file name.
2. Choose **File → Save as MAP**.
3. Copy the file into the `projects` folder on the SD card.
4. On the NerdSEQ, open the Mapping screen and choose **SHIFT+NERD → Import Mapping**. See [XOR's manual](https://xor.eu/manual/#mapping).

A `.MAP` file does not hold comments or colours. Save as JSON too if you want to keep them.

## Good to know

- Your mappings stay in this browser, in [two slots](./slots-undo-history.md). Nothing is uploaded. Clearing the browser's site data deletes them, so save files you want to keep.
- [MIDI](./midi.md) (the monitor and MIDI learn) needs a browser with Web MIDI, such as Chrome or Edge.
- The **Help line** at the bottom says what the pointer or the focus is on. Press **?** for [all keys](./keys.md).

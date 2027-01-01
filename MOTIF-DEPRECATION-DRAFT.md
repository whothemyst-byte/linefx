# `.motif` language deprecation notice draft

**Draft only. Do not send or publish without explicit approval.**

The `.motif` source extension is deprecated. LineFX 1.0.2 continues to read
`.motif` files and imports and reports warning `LINEFX-W001`. Use `.lfx` for
new source files. To migrate an existing project, rename its `.motif` files
to `.lfx` and update import paths that refer to them. No removal date has
been set; any future removal will be announced in advance.

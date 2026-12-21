# Local PDF Editor

**[Open the editor](https://lifesavcer.github.io/pdf-editor/?lang=en)** · **[افتح المحرّر بالعربية](https://lifesavcer.github.io/pdf-editor/?lang=ar)**

Add English or Arabic text, mark up a scan, place a signature image and reorganize PDF pages. Switch languages with the button in the header without losing your edits. The editor runs in your browser and needs no account.

[![Local PDF Editor with an example workshop plan and an added note](preview.png)](https://lifesavcer.github.io/pdf-editor/)

## Make an edited copy

1. Choose **Open PDF**. Use a copy of a non-sensitive document for your first test.
2. Enter your text, choose **Add text** and click the page. Select an added item to move it, change its appearance or remove it.
3. Use **Image or signature** to add an image. The page panel lets you duplicate, move, rotate or delete pages.
4. Choose **Save a copy**. Open the downloaded `_edited.pdf` to check the layout, especially on rotated pages. Save before closing the tab or opening a new file.

| Shortcut | Action |
| --- | --- |
| Ctrl / Cmd + S | Download an edited copy |
| Ctrl / Cmd + Z | Undo |
| Ctrl / Cmd + Shift + Z or Ctrl + Y | Redo |
| Delete or Backspace | Remove a selected item outside a text field |

## Privacy and limitations

- The editor processes your file in memory. The hosted app retrieves its code, fonts and other rendering assets from this site. It does not send document bytes to a server.
- **Cover draws a white rectangle. The original content remains recoverable.** Use a dedicated redaction tool for confidential information.
- New text is saved as a visual overlay. The editor does not rewrite the original text, run OCR or produce a certificate-based digital signature. Editing can invalidate existing signatures. Encrypted files and some interactive forms may be unsupported.
- On a phone, scroll past the preview to find the editing tools and page thumbnails.

## Run locally

Serve the entire repository from its root, for example with `python -m http.server 8000 --bind 127.0.0.1`, then open [the editor on localhost](http://127.0.0.1:8000/pdf-editor/). The hosted edition shares assets with two other apps in this repository.

Developed by [Dr. Msallam Alhamada](https://github.com/lifesavcer) with assistance from OpenAI Codex. Original editor code is available under [GNU GPL v3](../LICENSE). [PDF.js and resource notices](../gesture-reader/pdfjs/licenses.txt) and [pdf-lib 1.17.1](../pdf-batch/licenses.txt) retain their respective licenses.


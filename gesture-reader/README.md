# Gesture PDF Reader

Developed by Dr. Msallam Alhamada

Use one hand to turn pages or scroll through a PDF. The reader runs directly in a modern browser. No browser extension or account is required.

## Getting started

1. Open the reader over HTTPS. Try the three practice pages with the arrow buttons or arrow keys.
2. Select **Open PDF** or drag a local PDF into the reading area. Choose an unlocked file up to 150 MB and 5,000 pages.
3. Choose **Turn pages** or **Smooth scroll**. Select **Start camera** and allow video access. The tracker downloads the first time you use it.
4. Keep one hand in view. For page turns, show it on the right of the mirrored preview for the next page or the left for the previous page. Move your hand out of view for half a second before repeating.
5. For smooth scrolling, raise your palm to move up or lower it to move down. The center is a neutral zone. The farther you move from the center, the faster you scroll.
6. Select **Stop camera** to end tracking. Hiding the tab, opening Help or closing the document also stops the camera.

## If something goes wrong

- Improve the lighting, use one hand and leave space around your palm. Two hands suspend control.
- If permission is denied or a model download is blocked, the manual controls remain available. Reload the page in a current desktop browser and check camera permissions before retrying.
- The web edition uses a canvas viewer. For text selection, searching, printing, forms, annotations or accessibility features, use **Open original**. The browser may open a new tab or download a local copy. Some uncommon PDF features may render differently.
- The percentage button resets zoom. The initial reference width is the smaller of the reading area and 890 pixels.

## Privacy and hosting

The app processes PDF bytes and camera frames in the browser. It requests video only, does not record camera footage and does not upload documents or camera frames. There is no analytics code or persistent reading history. The optional camera mode contacts jsDelivr and Google Storage to load hand tracking resources. These providers receive normal web requests, including the network address. Do not grant camera access if such requests are unsuitable for your environment.

For self-hosting, serve this directory as a static site over HTTPS or localhost. Serve `.mjs` as JavaScript and `.bin` as binary data. The camera needs browser permission and access to the dependency URLs listed below. No database or backend is needed. The header link leads back to the parent tools directory.

## Credits and licenses

- [PDF.js](https://github.com/mozilla/pdf.js), Mozilla Foundation, version 6.5.438, Apache License 2.0. The viewer uses the original PDF.js core and worker modules. The bundled fonts, character maps and image decoders retain their respective [licenses and notices](pdfjs/licenses.txt). The reader groups 185 asset files into one local resource pack. Its first four bytes store a little-endian index length, followed by a UTF-8 JSON index of byte ranges and the original file bytes.
- [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) by Google, [Apache License 2.0](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE). The camera loads [the pinned runtime](https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/vision_bundle.mjs), its corresponding WebAssembly files and the [Hand Landmarker model, float16 version 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) on demand. See the [Hand Landmarker documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker).

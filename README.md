# Open tools for study and everyday work

**[Explore the collection](https://lifesavcer.github.io/)** · [Report a problem](https://github.com/lifesavcer/lifesavcer.github.io/issues/new) · [Meet the developer](https://github.com/lifesavcer)

I'm Dr. Msallam Alhamada, a physician from Syria. I built these tools to study medicine, make reading more accessible and spend less time on repetitive paperwork. You can try the web apps without an account.

[![Directory preview featuring the hands-free PDF reader](preview.png)](https://lifesavcer.github.io/)

## Choose a tool

| Open | What you can do | Code |
| --- | --- | --- |
| [CardioScope 3D](https://lifesavcer.github.io/cardioscope/) | Listen to 16 synthesized heart sounds and murmurs. Explore where to listen on a 3D model. | [Source](cardioscope/) |
| [Gesture PDF Reader](https://lifesavcer.github.io/gesture-reader/) | Turn pages or scroll with a wave. Try the practice guide before you open your own PDF. | [Source](gesture-reader/) |
| [PDF Batch Signer](https://lifesavcer.github.io/pdf-batch/) | Place a signature image on multiple PDFs and export copies in a ZIP. Your originals stay untouched. | [Source](pdf-batch/) |
| [Local PDF Editor](https://lifesavcer.github.io/pdf-editor/) | Add text, drawings and signature images. Rotate, reorder, duplicate or delete pages and save a new PDF. Available in English and Arabic. | [Source](pdf-editor/) |
| [Clinical Decision Tools](https://lifesavcer.github.io/health-calculators/) | Work through seven clinical calculators with fictional cases, scoring steps and references. | [Source](health-calculators/) |
| [Ishara](https://lifesavcer.github.io/ishara/) | Review a child’s movements and sounds with caregiver prompts. Keep a seven-day journal on your device. | [Source](ishara/) |
| [Anki Gesture Control](https://lifesavcer.github.io/anki-gesture/) | Review flashcards with gestures. Download the Anki add-on and follow the setup guide. | [Source](anki-gesture/) |
| [Grant Hours Allocator](https://lifesavcer.github.io/grant-hours/) | Split working hours across grants and check the totals before preparing a timesheet. | [Source](grant-hours/) |
| [Take-home Pay](https://lifesavcer.github.io/salary/) | Adjust tax brackets and deductions to see how much of your monthly pay you keep. | [Source](salary/) |
| [Faraid · Islamic Inheritance](https://lifesavcer.github.io/inheritance/) | Explore five examples, compare family counts and see the reason for each share in English or Arabic. | [Source and scope](inheritance/) |
| [Car Cost Calculator](https://lifesavcer.github.io/car-cost/) | Estimate the cost of driving and see how fuel and ownership expenses add up. | [Source](car-cost/) |
| [Download Time](https://lifesavcer.github.io/download-time/) | Enter a file size and connection speed to estimate the transfer time and local finish time. | [Source](download-time/) |
| [LegionLights](https://github.com/lifesavcer/LegionLights) | Sync four-zone RGB lighting with music, voice or typing on compatible Lenovo Legion keyboards. | [Separate repository](https://github.com/lifesavcer/LegionLights) |

## Try a project

- **Without a camera** — open [Gesture PDF Reader](https://lifesavcer.github.io/gesture-reader/) and use the arrow keys to explore the practice pages. Camera control is optional.
- **Without a document** — try [CardioScope 3D](https://lifesavcer.github.io/cardioscope/) with headphones at low volume. Compare two murmurs and check when each occurs.
- **With a sample document** — open [PDF Batch Signer](https://lifesavcer.github.io/pdf-batch/) with a disposable PDF and a test image. Check the preview and open the exported copy before processing a real batch. A visible signature image provides no certificate or identity verification.

## Privacy and limitations

- The web apps work in the browser. The hosting service receives ordinary web requests. The [PDF reader](gesture-reader/README.md) fetches optional tracking assets from jsDelivr and Google Storage when you start the camera. Neither the reader nor the signer uploads document content.
- Local PDF Editor processes your document in your browser without uploading it. Covering text leaves the original content underneath. Use a dedicated redaction tool to remove sensitive information before sharing.
- Ishara runs its models locally. Its example image is AI-generated. The speech and vision models download on demand and can take time over a slow connection. Journal entries you save use browser storage. Clear the journal on shared devices. Only use media you have permission to process.
- CardioScope uses synthesized audio. Clinical Decision Tools is a study edition with fictional examples. Ishara helps caregivers record observations and cannot infer intent, diagnose illness or rule out an emergency. Keep identifying information and patient data out of these tools.
- Calculator results are estimates. Check your actual tax rules, employment agreements and grant terms before relying on them.
- Faraid illustrates selected Sunni inheritance rules for a limited set of relatives. Consult a qualified local authority before distributing property. See its [assumptions and exclusions](inheritance/README.md).
- The Anki add-on and LegionLights run on the desktop. Read their installation notes and compatibility requirements before use.

## Run locally

Clone the repository and start a static server in the repository root. For example, with Python 3 installed, run `python -m http.server 8000 --bind 127.0.0.1` and visit [localhost](http://127.0.0.1:8000/). Use HTTPS or localhost for camera and microphone access. Serve `.mjs` as JavaScript and `.wasm` as WebAssembly. Opening the HTML files directly can block modules and model downloads.

## Run the checks

From the repository root, use a current Node.js LTS release and Python 3.12 or newer.

```sh
npm --prefix tests install --ignore-scripts
npm --prefix tests test
node tests/inheritance.mjs
python -B tests/test_controller.py
```

These tests cover the reader's gesture timing, caregiver prompts, Anki controls, clinical calculator examples and download estimates. They use synthetic inputs and a mock Anki reviewer. Hardware compatibility and clinical accuracy need separate evaluation.

## Contribute

Reproduce the issue with a made-up example first. Include the browser, operating system, tool name, steps and expected result in a [GitHub issue](https://github.com/lifesavcer/lifesavcer.github.io/issues). Please leave out private documents, signatures, recordings and personal data. For changes to clinical content, include the primary reference, units and a boundary test.

## Licenses

Original code by [Dr. Msallam Alhamada](https://github.com/lifesavcer), developed with assistance from OpenAI Codex. The original web tools use [GNU GPL v3.0](LICENSE). The Anki add-on uses the GNU AGPL v3.0 or later as described in its folder. LegionLights has its own repository and license.

Third-party software and models retain their own licenses. See [PDF Batch Signer](pdf-batch/licenses.txt), [Gesture PDF Reader](gesture-reader/README.md#credits-and-licenses), CardioScope’s in-app Three.js notice and the bundled Ishara notices for [audio](ishara/audio/NOTICE.txt), [speech](ishara/speech/LICENSES.txt), [vision](ishara/vision/NOTICE.txt), [facial landmarks](ishara/vision/FACE-NOTICE.txt) and [icons](ishara/lucide-license.txt).


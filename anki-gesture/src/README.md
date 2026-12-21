# Anki Gesture Control 3.1.0

Developed by [Dr. Msallam Alhamada](https://github.com/lifesavcer) with help from OpenAI Codex. Independent add-on for Anki Desktop, released under AGPL-3.0-or-later.

Use one hand in a mirrored camera preview on Windows, or enable touchpad and mouse controls. Both input modes start off. Ratings change the review schedule. Make a backup and practice in a disposable deck before using this add-on on real cards. If you already installed the local edition, back up its configuration before replacing it.

## Install

1. Download [Anki-Gesture-Control-3.1.0.ankiaddon](https://lifesavcer.github.io/anki-gesture/Anki-Gesture-Control-3.1.0.ankiaddon). Save it without unzipping. If your browser adds a .zip suffix, remove that extra suffix.
2. Open Anki Desktop and choose **Tools → Add-ons → Install from file**. Select the add-on file and restart Anki.
3. Look under **Tools → Gesture Control** for the test options. The add-on calls internal reviewer functions. Updates to Anki may affect compatibility. This project has no mobile or AnkiWeb integration.

## Touchpad and mouse

Select **Gesture Control → Enable Touchpad and Mouse Grading** in the Tools menu. Click or swipe to show the answer. On the answer side, drag left for **Again** or right for the **highest available rating**. A single click selects Again and a double click selects the highest rating. Use Anki’s regular buttons for intermediate ratings. The toggle resets when your profile closes.

## Optional camera setup for Windows x64

Install a 64-bit copy of [Python 3.12](https://www.python.org/downloads/windows/) with the Python launcher. In Anki, open **Tools → Add-ons**, select this add-on and choose **View Files**. Open PowerShell in that folder, where requirements.txt is located. Use a new environment if you have no existing installation in this location.

```powershell
$envDir = Join-Path $env:LOCALAPPDATA 'AnkiGestureControl\venv'
py -3.12 -m venv $envDir
& "$envDir\Scripts\python.exe" -m pip install -r .\requirements.txt
& "$envDir\Scripts\python.exe" -m pip check
```

This step downloads dependencies from PyPI. It can take several minutes. Only use the optional camera mode after installation succeeds. It needs a webcam and Windows permission for desktop camera access.

1. Choose **Test Camera** and then **Test Hand Tracking** from the Tools menu. These test modes do not grade cards. Press Q to exit each preview.
2. Start a test review and choose **Start Camera**. Hold one hand in view until the answer appears. Remove your hand until the indicator is ready.
3. Show your hand on the **left of the mirrored preview** for Again, or the **right** for the highest rating. Remove it again before the next gesture. Keep other people’s hands out of frame.
4. In the preview, press **P** to pause or **Q** or **Esc** to stop. You can also use **Stop Camera** in Anki. Close the preview when you take a break.

If the wrong camera is selected, open the add-on configuration and change `camera_index` from 0 to the correct index. Use **Sensitivity** to adjust how long a hand must be visible. Stop and restart tracking to use a new configuration.

## Privacy and troubleshooting

Camera frames are processed locally by a separate Python process. The worker sends hand-side events over the local loopback interface. It does not record camera frames or send them to a remote server. The add-on can write tuning settings and a diagnostic log in its user_files directory. Review and redact personal paths before sharing errors. Anki's own scheduling and sync settings still apply.

To disable the add-on, stop the camera, go to **Tools → Add-ons**, select the add-on, toggle it off and restart. The optional Python environment is separate. Report reproducible problems using a fictional test card in [GitHub Issues](https://github.com/lifesavcer/lifesavcer.github.io/issues). Please include your Anki version and operating system.

[Source code](https://github.com/lifesavcer/lifesavcer.github.io/tree/main/anki-gesture/src) · [License](LICENSE) · [Collection](https://lifesavcer.github.io/)


# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 Dr. Msallam Alhamada
"""Anki Gesture Control 3.1 -- camera-first diagnostics and gesture control.

Anki's Python never imports MediaPipe/OpenCV. A separate helper performs local
hand detection, sends authenticated loopback events and can run in test mode.
"""
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import time

from aqt import mw
from aqt.qt import QAction, QInputDialog, QTimer
from aqt.utils import showInfo, showWarning, tooltip

ADDON_DIR = Path(__file__).resolve().parent
DEFAULTS = json.loads((ADDON_DIR / "config.json").read_text(encoding="utf-8"))
PRESETS = {
    'Instant': dict(sensitivity_mode='fast', hold_seconds=0.0, reset_seconds=.18, cooldown_seconds=.38),
    'Balanced (default)': dict(sensitivity_mode='balanced', hold_seconds=.24, reset_seconds=.23, cooldown_seconds=.43),
    'Careful': dict(sensitivity_mode='careful', hold_seconds=.42, reset_seconds=.30, cooldown_seconds=.55),
}


def config():
    loaded = mw.addonManager.getConfig(__name__) or {}
    return {**DEFAULTS, **{key: loaded[key] for key in DEFAULTS if key in loaded}}


def py_command():
    if sys.platform != 'win32':
        raise RuntimeError('The optional camera worker requires Windows.')
    python = Path(os.environ['LOCALAPPDATA']) / 'AnkiGestureControl/venv/Scripts/python.exe'
    if not python.is_file():
        raise FileNotFoundError('Camera dependencies were not found. See the camera setup instructions in README.md.')
    return [str(python), '-B']


class CameraController:
    def __init__(self):
        self.socket = None
        self.process = None
        self.token = None
        self.log_handle = None
        self.log_path = None
        self.demo = False
        self.camera_only = False
        self.last_action = -1e10
        self.timer = QTimer(mw)
        self.timer.setInterval(40)
        self.timer.timeout.connect(self.poll)

    def start(self, demo=False, camera_only=False):
        if self.process and self.process.poll() is None:
            tooltip('Gesture camera already running. Stop it to change mode.')
            return
        self.stop(silent=True)
        try:
            self.demo = bool(demo)
            self.camera_only = bool(camera_only)
            self.socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            self.socket.bind(('127.0.0.1', 0))
            self.socket.setblocking(False)
            port = self.socket.getsockname()[1]
            self.token = secrets.token_urlsafe(24)
            c = config()
            user_files = ADDON_DIR / 'user_files'
            user_files.mkdir(exist_ok=True)
            tuning_path = user_files / 'camera_tuning.json'
            self.log_path = user_files / 'camera.log'
            self.log_handle = open(self.log_path, 'w', encoding='utf-8')
            command = py_command() + [
                str(ADDON_DIR / 'helper.py'),
                '--parent-pipe',
                '--camera', str(int(c['camera_index'])),
                '--tuning', str(tuning_path),
                '--hold', str(float(c['hold_seconds'])),
                '--reset', str(float(c['reset_seconds'])),
                '--cooldown', str(float(c['cooldown_seconds'])),
            ]
            if self.camera_only:
                command.append('--camera-only')
            elif self.demo:
                command.append('--demo')
            else:
                command.extend(['--port', str(port), '--token', self.token])
            creationflags = getattr(subprocess, 'CREATE_NO_WINDOW', 0) if sys.platform == 'win32' else 0
            self.process = subprocess.Popen(command, cwd=str(ADDON_DIR),
                                            stdin=subprocess.PIPE,
                                            stdout=self.log_handle, stderr=subprocess.STDOUT,
                                            creationflags=creationflags)
            self.last_action = -1e10
            self.timer.start()
            tooltip('Opening camera (offline). Open Tools > Gesture Control: View Diagnostic Log if no window appears.', period=3800)
        except Exception as exc:
            self.stop(silent=True)
            showWarning('Cannot start gesture camera:\n' + str(exc) +
                        '\n\nOpen Tools > Add-ons > Anki Gesture Control > View Files and read README.md.')

    def _act(self, zone):
        if zone not in ('left', 'right') or mw.state != 'review' or not getattr(mw.reviewer, 'card', None):
            return
        reviewer = mw.reviewer
        now = time.monotonic()
        if now - self.last_action < .27:
            return
        if reviewer.state == 'question':
            self.last_action = now
            reviewer._showAnswer()
            tooltip('Gesture: Show Answer', period=700)
        elif reviewer.state == 'answer':
            options = list(reviewer._answerButtonList())
            if not options:
                return
            if zone == 'left':
                if not any(value == 1 for value, _ in options):
                    return
                rating, label = 1, 'Again'
            elif zone == 'right':
                rating, label = max(options, key=lambda button: button[0])
                if rating <= 1:
                    return
            else:
                return
            self.last_action = now
            reviewer._answerCard(rating)
            tooltip('Gesture: ' + label, period=750)

    def poll(self):
        if self.process is not None and self.process.poll() is not None:
            code = self.process.returncode
            log_path = self.log_path
            self.stop(silent=True)
            if code:
                msg = 'Camera helper exited unexpectedly (code %s).' % code
                if log_path and log_path.exists():
                    tail = log_path.read_text(encoding='utf-8', errors='replace')[-3500:]
                    msg += '\n\n' + tail
                showWarning(msg)
            else:
                tooltip('Camera stopped. Start it again from Tools.', period=1700)
            return
        if not self.socket or self.demo or self.camera_only:
            return
        for _ in range(16):
            try:
                packet, address = self.socket.recvfrom(2048)
            except (BlockingIOError, OSError):
                break
            if address[0] != '127.0.0.1':
                continue
            try:
                payload = json.loads(packet.decode('utf-8'))
                if not self.token or payload.get('token') != self.token:
                    continue
                ts = float(payload['ts'])
                if not 0 <= time.perf_counter() - ts <= .50:
                    continue  # Do not grade using stale recognition after a stall.
                zone = payload.get('zone')
            except (KeyError, UnicodeDecodeError, ValueError, TypeError, AttributeError):
                continue
            if zone in ('left', 'right') and not self.demo and not self.camera_only:
                self._act(zone)

    def stop(self, silent=False):
        self.timer.stop()
        if self.process and self.process.poll() is None:
            try:
                self.process.stdin.close()
            except OSError:
                pass
            try:
                self.process.wait(timeout=6)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=1.0)
        self.process = None
        if self.socket:
            self.socket.close()
        self.socket = None
        self.token = None
        if self.log_handle:
            self.log_handle.close()
        self.log_handle = None
        if not silent:
            tooltip('Camera gesture control stopped')


controller = CameraController()


def choose_sensitivity():
    labels = list(PRESETS)
    current = str(config().get('sensitivity_mode', 'balanced'))
    idx = {'fast': 0, 'balanced': 1, 'careful': 2}.get(current, 1)
    value, ok = QInputDialog.getItem(
        mw, 'Gesture Control', 'Camera sensitivity:', labels, idx, False)
    if not ok:
        return
    c = config()
    c.update(PRESETS[value])
    mw.addonManager.writeConfig(__name__, c)
    tuning = ADDON_DIR / 'user_files' / 'camera_tuning.json'
    try:
        tuning.unlink(missing_ok=True)  # A preset intentionally resets previous hotkey tuning.
    except OSError as exc:
        showWarning(f"Cannot reset saved gesture calibration: {exc}")
        return
    if controller.process and controller.process.poll() is None:
        demo, camera_only = controller.demo, controller.camera_only
        controller.stop(silent=True)
        controller.start(demo=demo, camera_only=camera_only)
    else:
        showInfo('Sensitivity updated to: ' + value + '\nStart the camera from Tools.')


def how_to():
    showInfo(
        'GESTURE CONTROL\n\n'
        'Practice in a test deck first. Ratings change your review schedule.\n\n'
        'Camera (Windows only)\n'
        'Install the optional camera dependencies following README.md.\n'
        'Try Test Camera, then Test Hand Tracking. Neither mode grades cards.\n'
        'In Start Camera mode, show one hand to reveal the answer.\n'
        'Remove it until READY, then show it on the left for Again or on the right for the highest available rating.\n'
        'P pauses detection. Q or Esc stops the camera. Use - or + to adjust hold time.\n\n'
        'Touchpad and mouse (off by default)\n'
        'Enable the toggle in Tools. Click or swipe to reveal. On the answer, a single click selects Again and a double click selects the highest rating. Drag left or right for the same ratings.\n'
        'The toggle resets when your profile closes.\n\n'
        'For installation help open Tools > Add-ons > Anki Gesture Control > View Files and read README.md.'
    )


def view_log():
    log = ADDON_DIR / 'user_files' / 'camera.log'
    if not log.exists():
        showInfo('No camera log yet. Try Tools > Gesture Control: Test Camera first.')
        return
    body = log.read_text(encoding='utf-8', errors='replace')[-5000:]
    showInfo('Camera diagnostic log: '+str(log)+'\n\n'+(body or '(empty log)'))


def add_menu_action(title, fn):
    action = QAction(title, mw)
    action.triggered.connect(fn)
    mw.form.menuTools.addAction(action)
    return action


start_action = add_menu_action('Gesture Control: Start Camera', lambda: controller.start(demo=False))
camera_only_action = add_menu_action('Gesture Control: Test Camera (no grading)', lambda: controller.start(demo=True, camera_only=True))
test_action = add_menu_action('Gesture Control: Test Hand Tracking (no grading)',
                              lambda: controller.start(demo=True))
stop_action = add_menu_action('Gesture Control: Stop Camera', controller.stop)
sensitivity_action = add_menu_action('Gesture Control: Sensitivity', choose_sensitivity)
log_action = add_menu_action('Gesture Control: View Diagnostic Log', view_log)
help_action = add_menu_action('Gesture Control: How to Use', how_to)
try:
    mw.app.aboutToQuit.connect(lambda: controller.stop(silent=True))
except AttributeError:
    pass

# Touchpad gestures are scoped to the current card and reviewer face.
from aqt import gui_hooks
from aqt.qt import QApplication
_pad_script = (ADDON_DIR / 'touchpad.js').read_text(encoding='utf-8')

def _install_pad(card, side):
    if not pad_action.isChecked():
        return
    params = [str(card.id), side, QApplication.doubleClickInterval()]
    script = _pad_script.replace('PARAMS', json.dumps(params), 1)
    def attach():
        reviewer = mw.reviewer
        if pad_action.isChecked() and mw.state == 'review' and reviewer.card and reviewer.card.id == card.id and reviewer.state == side:
            reviewer.web.eval(script)
    attach()
    QTimer.singleShot(250, attach)
    QTimer.singleShot(850, attach)

def _pad_message(handled, message, context):
    if not isinstance(message, str) or not message.startswith('ankiPad:'):
        return handled
    reviewer = mw.reviewer
    parts = message.split(':')
    if (pad_action.isChecked() and context is reviewer and mw.state == 'review' and reviewer.card and
            len(parts) == 4 and parts[1] == str(reviewer.card.id) and parts[2] == reviewer.state):
        action = parts[3]
        if reviewer.state == 'question' and action == 'show':
            controller.last_action = time.monotonic()
            reviewer._showAnswer()
        elif reviewer.state == 'answer' and action in ('left', 'right'):
            controller._act(action)
    return (True, None)

def toggle_pad(checked):
    reviewer = getattr(mw, "reviewer", None)
    if reviewer and getattr(reviewer, "web", None):
        reviewer.web.eval("if (window.ankiPad) { clearTimeout(window.ankiPad.timer); window.ankiPad.enabled = false; }")
    if checked and mw.state == "review" and reviewer and reviewer.card and reviewer.state in ("question", "answer"):
        _install_pad(reviewer.card, reviewer.state)
    tooltip("Touchpad and mouse grading " + ("enabled" if checked else "disabled"))


def close_profile(*_):
    pad_action.setChecked(False)
    controller.stop(silent=True)


pad_action = add_menu_action("Gesture Control: Enable Touchpad and Mouse Grading", toggle_pad)
pad_action.setCheckable(True)
pad_action.setChecked(False)
gui_hooks.profile_will_close.append(close_profile)
gui_hooks.reviewer_did_show_question.append(lambda card: _install_pad(card, 'question'))
gui_hooks.reviewer_did_show_answer.append(lambda card: _install_pad(card, 'answer'))
gui_hooks.webview_did_receive_js_message.append(_pad_message)

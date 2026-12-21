# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 Dr. Msallam Alhamada
"""Anki Gesture Control 3.1 camera worker: no network on launch.

Uses MediaPipe 0.10.21 legacy Hands (model shipped inside the wheel).
The Anki process never imports OpenCV or MediaPipe; its bridge receives
one-way authenticated loopback UDP gesture events.
"""
import argparse
import json
import pathlib
import socket
import sys
import time
import ctypes
import msvcrt
import traceback

from gesture_logic import GestureGate, Settings, classify_positions, palm_positions

WINDOW = 'Anki Gesture Control 3.1 - mirrored camera'


def load_tuning(path, settings):
    if not path or not path.is_file():
        return
    try:
        tuning = json.loads(path.read_text(encoding='utf-8'))
        if 'hold_seconds' in tuning:
            settings.hold_seconds = max(0., min(.8, float(tuning['hold_seconds'])))
    except (ValueError, OSError, TypeError):
        print('Tuning invalid. Defaults used.', flush=True)


def save_tuning(path, settings):
    if not path:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({
        'hold_seconds': round(settings.hold_seconds, 3),
    }, indent=2) + '\n', encoding='utf-8')


def camera_indices(requested):
    # Open only the selected camera, even if a different device is available.
    return [requested]


def open_camera(cv2, requested):
    backends = ([('DirectShow', cv2.CAP_DSHOW), ('Media Foundation', cv2.CAP_MSMF),
                 ('Auto', cv2.CAP_ANY)] if sys.platform == 'win32'
                else [('Auto', cv2.CAP_ANY)])
    errors = []
    for i in camera_indices(requested):
        for name, backend in backends:
            cap = cv2.VideoCapture(i, backend)
            try:
                if not cap.isOpened():
                    errors.append(f'{i}/{name}: not opened')
                    continue
                # Do not claim camera success on isOpened(): virtual cameras
                # can open but never produce a single frame.
                cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
                cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
                for attempt in range(5):
                    ok, frame = cap.read()
                    if ok and frame is not None and getattr(frame, 'size', 0):
                        print(f'CAMERA_OK index={i} backend={name}', flush=True)
                        return cap, frame, i
                    time.sleep(.08)
                errors.append(f'{i}/{name}: opened but no frames')
            finally:
                # Only release candidates that did not return successfully.
                if 'frame' not in locals() or not (ok and frame is not None and getattr(frame, 'size', 0)):
                    cap.release()
                frame = None
                ok = False
    print('Camera backend checks: ' + '; '.join(errors), flush=True)
    raise RuntimeError('CAMERA_NOT_AVAILABLE: Windows Camera app check, close Zoom/Teams, '
                       'enable Windows Settings > Privacy & security > Camera > '
                       'Let desktop apps access your camera. Check camera_index in the add-on configuration.')


def put(cv2, frame, txt, pos, size=.58, color=(245,245,245), thick=1):
    cv2.putText(frame, txt, pos, cv2.FONT_HERSHEY_SIMPLEX, size, color, thick, cv2.LINE_AA)


def preview(cv2, frame, settings, gate, positions, zones, fps, now, status,
            status_until, paused, only_camera):
    h, w = frame.shape[:2]
    if only_camera:
        cv2.rectangle(frame, (0,0), (w,84), (20,30,20), -1)
        put(cv2, frame, 'CAMERA WORKS - no AI needed', (12,28), .70, (150,255,150), 2)
        put(cv2, frame, 'Close this window with Q or ESC', (12,61), .54)
        put(cv2, frame, f'{fps:.0f} FPS', (12,h-15), .54)
        return
    cv2.line(frame, (w//2, 0), (w//2, h), (140,140,140), 1)
    cv2.rectangle(frame, (0,0), (w,70), (20,20,20), -1)
    put(cv2, frame, 'LEFT: AGAIN', (12,28), .66, (180,210,255), 2)
    put(cv2, frame, 'RIGHT: HIGHEST', (w//2+12,28), .66, (150,255,175), 2)
    put(cv2, frame, 'QUESTION: one hand reveals the answer', (12,56), .54)
    for x,y in positions:
        p=(int(x*w),int(y*h))
        cv2.circle(frame, p, 11, (20,20,20), -1)
        cv2.circle(frame, p, 8, (50,230,110), -1)
    cv2.rectangle(frame, (0,h-94), (w,h), (20,20,20), -1)
    if paused: title='PAUSED (P to resume)'
    elif now<status_until: title=status
    elif not gate.armed: title='MOVE HAND OUT OF FRAME TO RESET'
    elif gate.candidate: title=f'CONFIRM {gate.candidate.upper()}  {gate.progress(now)*100:.0f}%'
    elif len(zones)>1: title='TWO HANDS VISIBLE - use ONE hand'
    else: title='READY - show ONE hand on either side'
    put(cv2, frame, title, (12,h-66), .58, (245,245,245), 2)
    cv2.rectangle(frame,(12,h-55),(w-12,h-48),(80,80,80),-1)
    if gate.armed and gate.candidate:
        cv2.rectangle(frame,(12,h-55),(12+int((w-24)*gate.progress(now)),h-48),(80,220,100),-1)
    put(cv2, frame, '- faster  + slower   P pause   Q quit',(12,h-29),.45)
    put(cv2, frame, f'Hold {settings.hold_seconds:.2f}s / {fps:.0f} FPS',
        (12,h-10),.45,(180,220,230))


def run(opts):
    def parent_closed():
        if not opts.parent_pipe:
            return False
        peek = ctypes.windll.kernel32.PeekNamedPipe
        handle = ctypes.c_void_p(msvcrt.get_osfhandle(0))
        if peek(handle, None, 0, None, None, None):
            return False
        error = ctypes.windll.kernel32.GetLastError()
        if error in (109, 232, 233):
            return True
        raise ctypes.WinError(error)
    try:
        import cv2
    except Exception as exc:
        raise RuntimeError('OPENCV_MISSING: follow README.md camera setup; ' + str(exc)) from exc
    print('WORKER_START: Python=' + sys.version.split()[0] + ' OpenCV=' + cv2.__version__, flush=True)
    cap, first_frame, actual_index = open_camera(cv2, opts.camera)
    print('Window opening now. Press Q to close.', flush=True)
    cv2.namedWindow(WINDOW, cv2.WINDOW_NORMAL)
    cv2.resizeWindow(WINDOW, 680, 530)
    # Make camera preview visible before starting model detection.
    cv2.imshow(WINDOW, cv2.flip(first_frame, 1))
    cv2.waitKey(1)
    settings = Settings(hold_seconds=max(0.,min(.8,opts.hold)),
                        reset_seconds=max(.14,min(.8,opts.reset)),
                        cooldown_seconds=max(.28,min(1.5,opts.cooldown)))
    tuning = pathlib.Path(opts.tuning) if opts.tuning else None
    load_tuning(tuning, settings)
    gate = GestureGate(settings)
    detector = None
    client = None
    try:
        if not opts.camera_only:
            try:
                import mediapipe as mp
                if not hasattr(mp, 'solutions'):
                    raise RuntimeError('MediaPipe API mismatch. Expected 0.10.21 (mp.solutions).')
                # The 0.10.21 Hands graph embeds its model; NO model download.
                detector = mp.solutions.hands.Hands(
                    static_image_mode=False, max_num_hands=2, model_complexity=0,
                    min_detection_confidence=.48, min_tracking_confidence=.48)
                print('HAND_TRACKER_OK MediaPipe=' + getattr(mp, '__version__', '?'), flush=True)
            except Exception as exc:
                raise RuntimeError('MEDIAPIPE_MISSING_OR_INCOMPATIBLE: follow README.md camera setup. '+str(exc)) from exc
        if not opts.demo and not opts.camera_only:
            if not (opts.port and opts.token):
                raise RuntimeError('ANKI_BRIDGE_MISSING: Start Camera from Anki or use --demo')
            client = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        fps, previous = 0.0, time.monotonic()
        failed_frames=0
        paused=False
        status='CAMERA OK - RECOGNIZING HANDS'
        status_until = time.monotonic() + 2
        while not parent_closed():
            ok, frame = cap.read()
            if not ok or frame is None:
                failed_frames += 1
                if failed_frames >= 18:
                    raise RuntimeError('CAMERA_STREAM_LOST: camera opened, then stopped sending frames')
                time.sleep(.04)
                continue
            failed_frames=0
            frame = cv2.flip(frame, 1)
            now = time.monotonic()
            dt=now-previous
            previous=now
            if dt>0:
                fps=(fps*.85 + .15/dt) if fps else 1/dt
            positions=[]; zones=[]
            if detector is not None:
                rgb=cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)
                rgb.flags.writeable=False
                res=detector.process(rgb)
                positions=palm_positions([h.landmark for h in (res.multi_hand_landmarks or [])])
                zones=classify_positions(positions,settings)
                if not paused:
                    gesture=gate.advance(zones,now)
                    if gesture:
                        if client:
                            pkt=json.dumps({'token':opts.token, 'zone':gesture, 'ts':time.perf_counter()}).encode('utf-8')
                            client.sendto(pkt,('127.0.0.1',opts.port))
                        status=('DEMO ' if opts.demo else 'SENT ')+gesture.upper()
                        status_until=now+.85
            preview(cv2,frame,settings,gate,positions,zones,fps,now,status,status_until,paused,opts.camera_only)
            cv2.imshow(WINDOW,frame)
            key=cv2.waitKey(1)&0xff
            if key in (27,ord('q')):
                break
            if key==ord('p') and not opts.camera_only:
                paused=not paused
                gate.armed=False
                gate.down_since=None
                gate.clear_candidate()
            changed=False
            if key in (ord('-'),ord('f')):
                settings.hold_seconds=max(0.,round(settings.hold_seconds-.04,3)); changed=True
            elif key in (ord('+'),ord('='),ord('s')):
                settings.hold_seconds=min(.8,round(settings.hold_seconds+.04,3)); changed=True
            if changed and not opts.camera_only:
                save_tuning(tuning,settings)
                gate.clear_candidate()
            try:
                if cv2.getWindowProperty(WINDOW, cv2.WND_PROP_VISIBLE) < 1:
                    break
            except cv2.error:
                break
    finally:
        if detector: detector.close()
        cap.release()
        cv2.destroyAllWindows()
        if client: client.close()
        print('CAMERA_CLOSED', flush=True)


def main():
    ap=argparse.ArgumentParser(description='Anki camera gesture control (3.1)')
    ap.add_argument('--parent-pipe',action='store_true')
    ap.add_argument('--port',type=int,default=0)
    ap.add_argument('--token',default='')
    ap.add_argument('--demo',action='store_true')
    ap.add_argument('--camera-only',action='store_true', help='Test webcam without MediaPipe or Anki')
    ap.add_argument('--camera',type=int,default=0)
    ap.add_argument('--tuning',default='')
    ap.add_argument('--hold',type=float,default=0.)
    ap.add_argument('--reset',type=float,default=.23)
    ap.add_argument('--cooldown',type=float,default=.43)
    opts=ap.parse_args()
    try:
        run(opts)
    except Exception as exc:
        print('GESTURE_ERROR: '+str(exc),file=sys.stderr,flush=True)
        traceback.print_exc()
        raise SystemExit(2)

if __name__=='__main__':
    main()

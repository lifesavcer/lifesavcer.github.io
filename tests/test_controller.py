"""Synthetic tests for the add-on package. No Anki installation or profile needed."""
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from types import ModuleType, SimpleNamespace as NS
from unittest.mock import Mock, patch
import unittest
import sys
import json

src = Path(__file__).resolve().parents[1] / 'anki-gesture' / 'src'
aqt = ModuleType('aqt')
qt = ModuleType('aqt.qt')
utils = ModuleType('aqt.utils')
sys.modules.update({'aqt': aqt, 'aqt.qt': qt, 'aqt.utils': utils})
aqt.qt = qt
aqt.utils = utils
utils.showInfo = Mock()
utils.tooltip = Mock()
utils.showWarning = Mock()
hooks = aqt.gui_hooks = NS(profile_will_close=[],reviewer_did_show_question=[],reviewer_did_show_answer=[],webview_did_receive_js_message=[])
mw = aqt.mw = Mock()
mw.addonManager.getConfig.return_value = None
mw.state = 'review'

class Action:
    def __init__(self, *args):
        self.triggered = Mock()
        self.checked = False
        self.toggled = Mock()
    def isChecked(self):
        return self.checked
    def setChecked(self, value):
        self.checked = value
    def setCheckable(self, value):
        self.checkable = value
qt.QAction = Action
qt.QTimer = Mock()
qt.QInputDialog = Mock()
qt.QApplication = NS(doubleClickInterval=lambda: 400)

def deny(*args, **kwargs):
    raise AssertionError("This test must never access a real socket or start a process.")

def load():
    spec = spec_from_file_location('offline_test_addon', src / '__init__.py')
    addon = module_from_spec(spec)
    sys.modules[spec.name] = addon
    spec.loader.exec_module(addon)
    return addon

class ControllerTest(unittest.TestCase):
    def setUp(self):
        for target in ['subprocess.Popen', 'socket.socket']:
            blocker = patch(target, side_effect=deny)
            blocker.start()
            self.addCleanup(blocker.stop)
        self.r = r = mw.reviewer = Mock()
        r.card = NS(id=123)
        r.state = 'question'
        mw.state = 'review'
        mw.addonManager.getConfig.return_value = None
        self.addon = addon = load()
        self.c = addon.controller
        self.pad = addon.pad_action
        self.now = 100
        addon.time = NS(perf_counter=lambda: self.now, monotonic=lambda: self.now)

    def untouched(self):
        self.r._showAnswer.assert_not_called()
        self.r._answerCard.assert_not_called()

    def test_default_settings(self):
        self.assertFalse(self.pad.isChecked())
        self.assertEqual(self.addon.config()['sensitivity_mode'], 'balanced')
        mw.addonManager.getConfig.return_value = {'extraSetting':'unexpected', 'camera_index':2}
        self.assertEqual(self.addon.config()['camera_index'],2)
        self.assertNotIn('extraSetting', self.addon.config())

    def test_profile_reset(self):
        self.pad.setChecked(True)
        self.c.stop = Mock()
        self.addon.close_profile()
        self.assertFalse(self.pad.isChecked())
        self.c.stop.assert_called_once_with(silent=True)

    def test_allowed_zones(self):
        for zone in ['center',None,'',{},'Left']:
            self.c._act(zone)
        self.untouched()
        for state,card in [('deckBrowser',NS(id=1)), ('review',None)]:
            mw.state = state
            self.r.card = card
            self.c._act('right')
            self.untouched()

    def test_review_question_to_answer_cooldown(self):
        self.c._act('right')
        self.r._showAnswer.assert_called_once_with()
        self.r.state = 'answer'
        self.r._answerButtonList.return_value = [(1,'Again'),(3,'Good'),(2,'Hard')]
        self.now += .20
        self.c._act('left')
        self.r._answerCard.assert_not_called()
        self.now += .10
        self.c._act('right')
        self.r._answerCard.assert_called_once_with(3)
        self.c._act('left')
        self.r._answerCard.assert_called_once_with(3)
        self.now += .30
        self.c._act('left')
        self.r._answerCard.assert_called_with(1)
        self.assertEqual(self.r._answerCard.call_count,2)

    def test_missing_ratings(self):
        self.r.state = 'answer'
        for buttons,side in [([], 'left'),([], 'right'),([(2,'Hard')],'left'),([(1,'Again')],'right')]:
            self.r._answerButtonList.return_value = buttons
            self.c._act(side)
        self.untouched()

    def receive(self, *packets):
        self.c.socket = Mock()
        self.c.socket.recvfrom.side_effect = [*packets, BlockingIOError()]
        self.c.poll()

    def packet(self,host='127.0.0.1',**kw):
        payload = dict(token='synthetic',ts=self.now,zone='left')
        payload.update(kw)
        return json.dumps(payload).encode('utf-8'),(host,1234)

    def test_event_timing_and_format(self):
        self.c.token = 'synthetic'
        self.receive(self.packet(ts=99.49), self.packet(ts=100.001), self.packet(ts=None),
                     self.packet(zone='unknown'), self.packet(token='other'),self.packet(host='192.0.2.1'),
                     (b'\xff',('127.0.0.1',1)),(b'[]',('127.0.0.1',1)),(b'{',('127.0.0.1',1)))
        self.untouched()
        self.c.token = None
        self.receive(self.packet(token=None))
        self.untouched()
        self.c.token = 'synthetic'
        self.receive(self.packet(ts=99.50), self.packet(zone='right'))
        self.r._showAnswer.assert_called_once_with()
        self.r._answerCard.assert_not_called()

    def test_camera_demos(self):
        self.c.token = 'synthetic'
        for camera,demo in [(True,False),(False,True),(True,True)]:
            self.c.camera_only = camera
            self.c.demo = demo
            self.receive(self.packet())
            self.c.socket.recvfrom.assert_not_called()
            self.untouched()

    def test_touchpad_reviewer_scope(self):
        msg = self.addon._pad_message
        r = self.r
        handled = (False,None)
        self.assertEqual(msg(handled,'unrelated',r),handled)
        self.assertEqual(msg(handled,None,r),handled)
        msg(handled,'ankiPad:123:question:show',r)
        self.untouched()
        self.pad.setChecked(True)
        msg(handled,'ankiPad:123:question:show',object())
        msg(handled,'ankiPad:123:question:show:again',r)
        msg(handled,'ankiPad:124:question:show',r)
        msg(handled,'ankiPad:123:answer:right',r)
        msg(handled,'ankiPad:123:question:left',r)
        mw.state = 'deckBrowser'
        msg(handled,'ankiPad:123:question:show',r)
        self.untouched()
        mw.state = 'review'
        self.assertEqual(msg(handled,'ankiPad:123:question:show',r),(True,None))
        self.r._showAnswer.assert_called_once_with()
        self.r.state = 'answer'
        self.r._answerButtonList.return_value = [(1,'Again'),(4,'Easy')]
        self.now += .1
        msg(handled,'ankiPad:123:answer:right',r)
        r._answerCard.assert_not_called()
        self.now += .4
        msg(handled,'ankiPad:123:answer:right',r)
        r._answerCard.assert_called_once_with(4)

    def test_script_injection_bound_to_card(self):
        self.addon._install_pad(self.r.card,'question')
        self.r.web.eval.assert_not_called()
        self.pad.setChecked(True)
        self.addon._install_pad(self.r.card,'question')
        self.r.web.eval.assert_called_once()
        js = self.r.web.eval.call_args.args[0]
        self.assertNotIn('PARAMS',js)
        self.assertIn('["123", "question", 400]',js)
        self.r.card = NS(id=456)
        for args in qt.QTimer.singleShot.call_args_list[-2:]:
            args.args[1]()
        self.r.web.eval.assert_called_once()
        self.pad.setChecked(False)
        self.addon.toggle_pad(False)
        self.assertIn('enabled = false',self.r.web.eval.call_args.args[0])

    def test_clean_stop(self):
        self.c.socket = sock = Mock()
        self.c.log_handle = handle = Mock()
        self.c.token = 'synthetic'
        self.c.process = proc = Mock()
        proc.poll.return_value = None
        proc.stdin.close.side_effect = OSError()
        self.c.stop(silent=True)
        self.assertIsNone(self.c.socket)
        self.assertIsNone(self.c.process)
        self.assertIsNone(self.c.log_handle)
        self.assertIsNone(self.c.token)
        sock.close.assert_called_once()
        handle.close.assert_called_once()
        proc.wait.assert_called_once()
        proc.kill.assert_not_called()

    def test_camera_gesture_stability(self):
        from offline_test_addon.gesture_logic import GestureGate,Settings,raised_zones
        settings = Settings(hold_seconds=.24,reset_seconds=.23,cooldown_seconds=.43)
        g = GestureGate(settings)
        positions = [[NS(x=.2,y=.3)]*21,[NS(x=.7,y=.3)]*21,[]]
        self.assertEqual(raised_zones(positions,settings),['left','right'])
        self.assertIsNone(g.advance(['left'],0))
        self.assertIsNone(g.advance(['left','right'],.20))
        self.assertIsNone(g.advance(['left'],.26))
        self.assertEqual(g.advance(['left'],.52),'left')
        self.assertIsNone(g.advance(['left'],1))
        self.assertIsNone(g.advance(['right'],1.5))
        self.assertIsNone(g.advance([],1.6))
        self.assertIsNone(g.advance([],1.9))
        self.assertIsNone(g.advance(['right'],2.0))
        self.assertEqual(g.advance(['right'],2.25),'right')

if __name__ == '__main__':
    unittest.main(verbosity=2)


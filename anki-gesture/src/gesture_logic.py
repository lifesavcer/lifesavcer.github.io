# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 Dr. Msallam Alhamada
"""Camera-only gesture detection: no face/gaze and no runtime dependencies.

The camera image is mirrored before landmark inference. Screen-left/screen-right
refer to the user's on-screen preview, NOT anatomical left/right hands.
"""
from dataclasses import dataclass
from typing import Optional


@dataclass
class Settings:
    hold_seconds: float = 0.0
    reset_seconds: float = 0.23
    cooldown_seconds: float = 0.43
    dropout_grace_seconds: float = 0.12


def palm_positions(hands):
    """Returns (x,y) for detected hands, from four palm knuckles.

    MP's keypoints 5, 9, 13, 17 are stable during wrist rotation. Ignore an
    incomplete hand rather than silently indexing into a wrong landmark list.
    """
    positions = []
    for hand in hands:
        if len(hand) < 18:
            continue
        knuckles = [hand[i] for i in (5, 9, 13, 17)]
        positions.append((sum(p.x for p in knuckles) / 4,
                          sum(p.y for p in knuckles) / 4))
    return positions


def classify_positions(positions, settings: Settings) -> list[str]:
    """Every detected palm belongs to one half of the mirrored frame."""
    return ["left" if x < .5 else "right" for x, _ in positions]


def raised_zones(hands, settings):
    """Keep compatibility with v1 classification API."""
    return classify_positions(palm_positions(hands), settings)


class GestureGate:
    """A stable entry triggers once; hands must leave the frame before another entry.

    A short transient tracking dropout is ignored. Re-arming requires an actual
    inactive interval, which avoids repeated scoring when a hand is held up.
    """
    def __init__(self, settings: Settings):
        self.settings = settings
        self.armed = True
        self.candidate: Optional[str] = None
        self.candidate_since: Optional[float] = None
        self.candidate_last_seen: Optional[float] = None
        self.down_since: Optional[float] = None
        self.last_fired = -1e12

    def clear_candidate(self):
        self.candidate = None
        self.candidate_since = None
        self.candidate_last_seen = None

    def advance(self, zones: list[str], now: float) -> Optional[str]:
        # Each detected hand within the activation region is counted.
        # Ambiguous/multiple hands cannot trigger a rating.
        zone = zones[0] if len(zones) == 1 and zones[0] in ("left", "right") else None

        if not self.armed:
            self.clear_candidate()
            if zones:
                self.down_since = None
            else:
                if self.down_since is None:
                    self.down_since = now
                if (now - self.down_since >= self.settings.reset_seconds
                        and now - self.last_fired >= self.settings.cooldown_seconds):
                    self.armed = True
            return None

        # Multiple hands is a deliberate
        # ambiguous gesture, not a tracking dropout: cancel immediately.
        if zone is None and zones:
            self.clear_candidate()
            return None
        # Missing detections can be intermittent under normal indoor light;
        # tolerate very short absences but never score on a missing frame.
        if zone is None:
            if (self.candidate_last_seen is not None
                    and now - self.candidate_last_seen > self.settings.dropout_grace_seconds):
                self.clear_candidate()
            return None

        if self.candidate != zone:
            # Invalidate a pending gesture only after it is no longer seen.
            if (self.candidate_last_seen is not None
                    and now - self.candidate_last_seen <= self.settings.dropout_grace_seconds):
                return None
            self.candidate = zone
            self.candidate_since = now
        self.candidate_last_seen = now

        if (self.candidate_since is not None
                and now - self.candidate_since >= self.settings.hold_seconds
                and now - self.last_fired >= self.settings.cooldown_seconds):
            fired = zone
            self.armed = False
            self.last_fired = now
            self.down_since = None
            self.clear_candidate()
            return fired
        return None

    def progress(self, now):
        if not self.armed:
            return 0.0
        if self.candidate_since is None:
            return 0.0
        return max(0., min(1., (now - self.candidate_since) / max(.01, self.settings.hold_seconds)))

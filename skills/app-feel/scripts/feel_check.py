#!/usr/bin/env python3
"""feel_check: a static checker for the feel of React Native screens.

It reads source text. It does not run the app, and it does not parse
TypeScript. Every rule is a pattern with a known blind spot, so every finding
is a place to look, not a verdict. Run with --explain for the blind spots.

Usage:
    python3 feel_check.py PATH [PATH ...] [options]

Exit codes:
    0  no finding at or above the --fail-on level
    1  at least one finding at or above the --fail-on level
    2  bad arguments or unreadable path

Python 3.8+, standard library only.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass, asdict
from typing import Dict, Iterable, List, Optional, Sequence, Set, Tuple

VERSION = "1.0.0"

SOURCE_EXT = (".tsx", ".ts", ".jsx", ".js")
SKIP_DIRS = {
    "node_modules", ".git", "dist", "build", ".expo", "ios", "android", "vendor",
    "coverage", "__tests__", "__mocks__", ".next", "web-build",
}
DEFAULT_DURATIONS = (0, 120, 200, 320)
DEFAULT_MIN_TARGET = 44
NEAR_LINES = 40

SEVERITY_ORDER = {"info": 0, "warn": 1}

RULES: Dict[str, Dict[str, str]] = {
    "FEEL001": {
        "title": "Animation ignores reduced motion",
        "finds": (
            "React Native core Animated or LayoutAnimation calls in a file with no "
            "reduced-motion check; ReduceMotion.Never; infinite withRepeat loops."
        ),
        "misses": (
            "Reanimated withTiming/withSpring are not flagged because they follow the "
            "system setting by default. A check done in a parent, a wrapper hook with "
            "another name (pass --motion-hook), or a CSS animation is not seen."
        ),
        "false_positives": (
            "A file that receives an already-reduced config through props. "
            "ReduceMotion.Never on an opacity-only fade is correct; mark it with "
            "'feel-ignore FEEL001: reason'."
        ),
    },
    "FEEL002": {
        "title": "Gesture with no accessible alternative nearby",
        "finds": (
            "Pan, pinch, rotation, fling, long-press, swipeable rows and PanResponder "
            "with no accessibilityActions in the file and no onPress within "
            f"{NEAR_LINES} lines."
        ),
        "misses": (
            "It cannot tell whether a nearby onPress does the same job as the gesture. "
            "Gestures inside third-party components are not seen."
        ),
        "false_positives": (
            "A gesture whose alternative lives in another file (a header button, a "
            "menu). Decorative drags such as a parallax."
        ),
    },
    "FEEL003": {
        "title": "Touch target below the minimum",
        "finds": (
            "Pressable and Touchable* tags whose literal width or height, plus literal "
            "hitSlop, is below the minimum. Sizes are read from inline style, from a "
            "StyleSheet entry in the same file, and from Tailwind h-/w-/size- classes."
        ),
        "misses": (
            "Sizes set by variables, by padding around content, by a parent, or by a "
            "style in another file. Custom button components (pass --touchable)."
        ),
        "false_positives": (
            "A small visual inside a larger pressable parent. A hitSlop given as a "
            "variable is trusted and never flagged."
        ),
    },
    "FEEL004": {
        "title": "Animation work on the JS thread",
        "finds": (
            "Core Animated.timing/spring/decay/event without useNativeDriver: true; "
            "runOnJS or scheduleOnRN called inside a per-frame worklet (onUpdate, "
            "onChange, onScroll, useAnimatedStyle, useDerivedValue, useFrameCallback)."
        ),
        "misses": (
            "setState in a scroll handler, heavy renders during a transition, and "
            "anything that needs a profiler to see."
        ),
        "false_positives": (
            "useNativeDriver: false is required when the animated property is layout "
            "or colour; the fix is then Reanimated, not the flag. A per-frame call "
            "that is guarded so it fires once (a threshold haptic) is fine."
        ),
    },
    "FEEL005": {
        "title": "Hard-coded duration outside the token set",
        "finds": "Literal numbers in duration: N, .duration(N) and animationDuration: N.",
        "misses": "Durations built from arithmetic or passed through variables.",
        "false_positives": (
            "Non-animation durations (a toast timeout, a video length). Token files "
            "themselves are skipped by name (tokens.*, motion-tokens.*)."
        ),
    },
    "FEEL006": {
        "title": "Screen file loads data but shows no loading, empty or error state",
        "finds": (
            "Files under app/, screens/ or pages/ (or named *Screen) that fetch data "
            "and contain no sign of a loading, an error or an empty branch."
        ),
        "misses": (
            "A state that exists but looks wrong. Offline and partial-data handling."
        ),
        "false_positives": (
            "Screens that delegate states to a child, a layout, a Suspense or error "
            "boundary in another file."
        ),
    },
}


@dataclass
class Finding:
    path: str
    line: int
    col: int
    rule: str
    severity: str
    message: str

    def format(self) -> str:
        return f"{self.path}:{self.line}:{self.col} {self.severity} {self.rule} {self.message}"


# --------------------------------------------------------------------------
# Source preparation
# --------------------------------------------------------------------------

def mask_comments(src: str) -> Tuple[str, Dict[int, str]]:
    """Blank out comments, keep line and column positions.

    Returns the masked text and a map of line number -> comment text on it.
    Quote characters inside JSX text can confuse this; single and double quoted
    strings are cut at the end of the line to limit the damage.
    """
    out: List[str] = []
    comments: Dict[int, str] = {}
    i, n, line = 0, len(src), 1

    def note(text: str, at: int) -> None:
        comments[at] = (comments.get(at, "") + " " + text).strip()

    while i < n:
        c = src[i]
        nxt = src[i + 1] if i + 1 < n else ""
        if c == "/" and nxt == "/":
            j = src.find("\n", i)
            j = n if j == -1 else j
            note(src[i:j], line)
            out.append(" " * (j - i))
            i = j
        elif c == "/" and nxt == "*":
            j = src.find("*/", i + 2)
            j = n if j == -1 else j + 2
            block = src[i:j]
            for k, part in enumerate(block.split("\n")):
                note(part, line + k)
            out.append("".join(ch if ch == "\n" else " " for ch in block))
            line += block.count("\n")
            i = j
        elif c in "'\"":
            j = i + 1
            while j < n and src[j] != c and src[j] != "\n":
                j += 2 if src[j] == "\\" else 1
            j = min(j + 1, n) if j < n and src[j] == c else j
            out.append(src[i:j])
            i = j
        elif c == "`":
            j = i + 1
            while j < n and src[j] != "`":
                j += 2 if src[j] == "\\" else 1
            j = min(j + 1, n)
            chunk = src[i:j]
            out.append(chunk)
            line += chunk.count("\n")
            i = j
        else:
            if c == "\n":
                line += 1
            out.append(c)
            i += 1
    return "".join(out), comments


class Source:
    def __init__(self, path: str, text: str):
        self.path = path
        self.raw = text
        self.text, self.comments = mask_comments(text)
        self._starts = [0]
        for m in re.finditer(r"\n", self.text):
            self._starts.append(m.end())
        self.file_ignores: Set[str] = set()
        self.line_ignores: Dict[int, Set[str]] = {}
        for ln, comment in self.comments.items():
            m = re.search(r"feel-ignore-file\s+([A-Z0-9, ]+)", comment)
            if m:
                self.file_ignores.update(re.findall(r"FEEL\d{3}", m.group(1)))
                continue
            m = re.search(r"feel-ignore\s+([A-Z0-9, ]+)", comment)
            if m:
                self.line_ignores.setdefault(ln, set()).update(re.findall(r"FEEL\d{3}", m.group(1)))

    def pos(self, offset: int) -> Tuple[int, int]:
        lo, hi = 0, len(self._starts) - 1
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if self._starts[mid] <= offset:
                lo = mid
            else:
                hi = mid - 1
        return lo + 1, offset - self._starts[lo] + 1

    def ignored(self, rule: str, line: int) -> bool:
        if rule in self.file_ignores:
            return True
        # Same line, or a comment on the line directly above.
        return any(rule in self.line_ignores.get(l, ()) for l in (line, line - 1))


def match_close(text: str, open_at: int) -> int:
    """Offset of the bracket that closes the one at open_at, or -1."""
    pairs = {"(": ")", "{": "}", "[": "]"}
    opener = text[open_at]
    closer = pairs[opener]
    depth, i, n = 0, open_at, len(text)
    while i < n:
        c = text[i]
        if c in "'\"":
            j = i + 1
            while j < n and text[j] != c and text[j] != "\n":
                j += 2 if text[j] == "\\" else 1
            i = j
        elif c == "`":
            j = i + 1
            while j < n and text[j] != "`":
                j += 2 if text[j] == "\\" else 1
            i = j
        elif c == opener:
            depth += 1
        elif c == closer:
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return -1


def call_args(text: str, paren_at: int) -> str:
    end = match_close(text, paren_at)
    return text[paren_at + 1:end] if end != -1 else text[paren_at + 1:paren_at + 400]


# --------------------------------------------------------------------------
# Rules
# --------------------------------------------------------------------------

RN_ANIMATED_IMPORT = re.compile(
    r"import\s*(?:type\s*)?\{[^}]*\bAnimated\b[^}]*\}\s*from\s*['\"]react-native['\"]", re.S
)
REDUCED_EVIDENCE = (
    r"useReducedMotion|isReduceMotionEnabled|reduceMotionChanged|\bReduceMotion\.(?:System|Always)\b|"
    r"ReducedMotionConfig|prefers-reduced-motion|\buseMotion\b"
)


class Options:
    def __init__(self, ns: argparse.Namespace, durations: Set[int]):
        self.min_target: float = ns.min_target
        self.durations = durations
        self.motion_hooks: List[str] = ns.motion_hook or []
        self.touchables: List[str] = ns.touchable or []
        self.rules: Set[str] = set(ns.rules.split(",")) if ns.rules else set(RULES)
        self.token_basenames: Set[str] = {os.path.basename(p) for p in (ns.tokens_file or [])}


def uses_core_animated(s: Source) -> bool:
    return bool(RN_ANIMATED_IMPORT.search(s.text))


def rule_reduced_motion(s: Source, opt: Options) -> Iterable[Finding]:
    evidence = REDUCED_EVIDENCE
    if opt.motion_hooks:
        evidence += "|" + "|".join(r"\b%s\b" % re.escape(h) for h in opt.motion_hooks)
    has_check = bool(re.search(evidence, s.text))

    if not has_check:
        if uses_core_animated(s):
            for m in re.finditer(r"\bAnimated\.(timing|spring|decay|loop)\s*\(", s.text):
                line, col = s.pos(m.start())
                yield Finding(s.path, line, col, "FEEL001", "warn",
                              f"Animated.{m.group(1)} runs with no reduced-motion check in this file")
        for m in re.finditer(r"\bLayoutAnimation\.(configureNext|easeInEaseOut|spring|linear)\s*\(", s.text):
            line, col = s.pos(m.start())
            yield Finding(s.path, line, col, "FEEL001", "warn",
                          f"LayoutAnimation.{m.group(1)} runs with no reduced-motion check in this file")

    for m in re.finditer(r"\bReduceMotion\.Never\b", s.text):
        line, col = s.pos(m.start())
        yield Finding(s.path, line, col, "FEEL001", "warn",
                      "ReduceMotion.Never forces this animation when the user asked for less motion; "
                      "keep it only for opacity or colour")

    for m in re.finditer(r"\bwithRepeat\s*\(", s.text):
        args = call_args(s.text, m.end() - 1)
        if re.search(r",\s*(-1|Infinity)\b", args):
            line, col = s.pos(m.start())
            note = "" if has_check else "; this file has no reduced-motion or calm-mode check"
            yield Finding(s.path, line, col, "FEEL001", "warn" if not has_check else "info",
                          "infinite withRepeat loop: stop it when motion is reduced and cancel it on unmount" + note)


GESTURE_PATTERNS: Sequence[Tuple[str, str]] = (
    (r"\bGesture\.(Pan|Pinch|Rotation|Fling|LongPress)\s*\(", "Gesture.{0}"),
    (r"\buse(Pan|Pinch|Rotation|Fling|LongPress)Gesture\s*\(", "use{0}Gesture"),
    (r"<(Pan|Pinch|Rotation|Fling|LongPress)GestureHandler\b", "{0}GestureHandler"),
    (r"\bPanResponder\.create\s*\(", "PanResponder"),
)
STRONG_ALTERNATIVE = r"accessibilityActions|onAccessibilityAction|onAccessibilityEscape|onMagicTap"


def swipeable_names(s: Source) -> Set[str]:
    names = {"Swipeable", "ReanimatedSwipeable"}
    for m in re.finditer(
        r"import\s+(\w+)[^;\n]*from\s*['\"]react-native-gesture-handler/(?:Reanimated)?Swipeable['\"]", s.text
    ):
        names.add(m.group(1))
    return names


def rule_gesture_alternative(s: Source, opt: Options) -> Iterable[Finding]:
    if re.search(STRONG_ALTERNATIVE, s.text):
        return
    press_lines = [s.pos(m.start())[0] for m in re.finditer(r"\bonPress\s*[=:]", s.text)]

    def near(line: int) -> bool:
        return any(abs(line - p) <= NEAR_LINES for p in press_lines)

    hits: List[Tuple[int, str]] = []
    for pattern, label in GESTURE_PATTERNS:
        for m in re.finditer(pattern, s.text):
            name = label.format(*m.groups()) if m.groups() else label
            hits.append((m.start(), name))
    for name in swipeable_names(s):
        for m in re.finditer(r"<%s\b" % re.escape(name), s.text):
            hits.append((m.start(), name))

    for offset, name in sorted(hits):
        line, col = s.pos(offset)
        if near(line):
            continue
        yield Finding(s.path, line, col, "FEEL002", "warn",
                      f"{name} has no accessibilityActions in this file and no onPress within "
                      f"{NEAR_LINES} lines; a gesture must not be the only way")

    # A long press hides an action. An onPress on the same element is a different action.
    for m in re.finditer(r"\bonLongPress\s*=", s.text):
        line, col = s.pos(m.start())
        yield Finding(s.path, line, col, "FEEL002", "warn",
                      "onLongPress has no accessibilityActions in this file; give the hidden action "
                      "a visible control or a screen-reader action")


TOUCHABLES = [
    "Pressable", "TouchableOpacity", "TouchableHighlight", "TouchableWithoutFeedback",
    "TouchableNativeFeedback", "RectButton", "BorderlessButton", "BaseButton", "AnimatedPressable",
]
SIZE_KEYS = ("width", "height", "minWidth", "minHeight")


def opening_tag_end(text: str, start: int) -> int:
    """End offset of the JSX opening tag that starts at `start` ('<')."""
    i, n, depth = start + 1, len(text), 0
    while i < n:
        c = text[i]
        if c in "'\"":
            j = i + 1
            while j < n and text[j] != c and text[j] != "\n":
                j += 1
            i = j
        elif c == "`":
            j = text.find("`", i + 1)
            i = n if j == -1 else j
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        elif c == ">" and depth == 0:
            return i
        i += 1
    return -1


def literal_sizes(obj: str) -> Dict[str, float]:
    """Top-level numeric width/height entries of an object literal body."""
    sizes: Dict[str, float] = {}
    depth = 0
    i, n = 0, len(obj)
    while i < n:
        c = obj[i]
        if c in "{[(":
            depth += 1
        elif c in "}])":
            depth -= 1
        elif depth == 0:
            m = re.match(r"\b(width|height|minWidth|minHeight)\s*:\s*(\d+(?:\.\d+)?)\s*(?=[,}\n]|$)", obj[i:])
            if m and (i == 0 or not (obj[i - 1].isalnum() or obj[i - 1] in "_$.")):
                sizes[m.group(1)] = float(m.group(2))
                i += m.end()
                continue
        i += 1
    return sizes


def stylesheet_entry(s: Source, name: str) -> Dict[str, float]:
    for m in re.finditer(r"(?<![\w$.])%s\s*:\s*\{" % re.escape(name), s.text):
        end = match_close(s.text, m.end() - 1)
        if end != -1:
            return literal_sizes(s.text[m.end():end])
    return {}


TAILWIND = re.compile(r"^(min-h|min-w|h|w|size)-(?:(\d+(?:\.\d+)?)|\[(\d+(?:\.\d+)?)px\]|(px))$")


def tailwind_sizes(tag: str) -> Dict[str, float]:
    sizes: Dict[str, float] = {}
    for m in re.finditer(r"className\s*=\s*(?:\{\s*)?(['\"`])(.*?)\1", tag, re.S):
        for token in m.group(2).split():
            if ":" in token:  # responsive or state variant: not the base size
                continue
            t = TAILWIND.match(token)
            if not t:
                continue
            kind, scale, px, one = t.groups()
            value = float(px) if px else 1.0 if one else float(scale) * 4
            for key in {"h": ["height"], "w": ["width"], "size": ["width", "height"],
                        "min-h": ["minHeight"], "min-w": ["minWidth"]}[kind]:
                sizes[key] = value
    return sizes


def hit_slop(tag: str) -> Optional[Dict[str, float]]:
    """Literal hitSlop per side. None means 'present but not literal': trust it."""
    m = re.search(r"\bhitSlop\s*=\s*\{", tag)
    if not m:
        return {"top": 0, "bottom": 0, "left": 0, "right": 0}
    end = match_close(tag, m.end() - 1)
    body = tag[m.end():end].strip() if end != -1 else ""
    if re.fullmatch(r"\d+(?:\.\d+)?", body):
        v = float(body)
        return {"top": v, "bottom": v, "left": v, "right": v}
    if body.startswith("{"):
        sides = {"top": 0.0, "bottom": 0.0, "left": 0.0, "right": 0.0}
        inner = body[1:-1]
        for key, value in re.findall(r"\b(top|bottom|left|right)\s*:\s*([^,}]+)", inner):
            value = value.strip()
            if not re.fullmatch(r"\d+(?:\.\d+)?", value):
                return None
            sides[key] = float(value)
        return sides
    return None


def rule_touch_target(s: Source, opt: Options) -> Iterable[Finding]:
    names = TOUCHABLES + opt.touchables
    pattern = re.compile(r"<(%s)(?=[\s/>])" % "|".join(re.escape(n) for n in names))
    for m in pattern.finditer(s.text):
        end = opening_tag_end(s.text, m.start())
        if end == -1:
            continue
        tag = s.text[m.start():end + 1]
        slop = hit_slop(tag)
        if slop is None:
            continue
        sizes: Dict[str, float] = {}
        for ref in re.finditer(r"\bstyles?\.(\w+)", tag):
            sizes.update(stylesheet_entry(s, ref.group(1)))
        sizes.update(tailwind_sizes(tag))
        for sm in re.finditer(r"\bstyle\s*=\s*\{", tag):
            close = match_close(tag, sm.end() - 1)
            body = tag[sm.end():close] if close != -1 else ""
            for om in re.finditer(r"\{", body):
                oc = match_close(body, om.start())
                if oc != -1:
                    sizes.update(literal_sizes(body[om.start() + 1:oc]))
        width = sizes.get("width", sizes.get("minWidth"))
        height = sizes.get("height", sizes.get("minHeight"))
        problems = []
        if width is not None and width + slop["left"] + slop["right"] < opt.min_target:
            problems.append(f"width {fmt(width + slop['left'] + slop['right'])}")
        if height is not None and height + slop["top"] + slop["bottom"] < opt.min_target:
            problems.append(f"height {fmt(height + slop['top'] + slop['bottom'])}")
        if problems:
            line, col = s.pos(m.start())
            yield Finding(s.path, line, col, "FEEL003", "warn",
                          f"<{m.group(1)}> touch target {' and '.join(problems)} is below "
                          f"{fmt(opt.min_target)} (hitSlop included); enlarge it or add hitSlop")


def fmt(v: float) -> str:
    return str(int(v)) if float(v).is_integer() else str(v)


FRAME_WORKLETS = re.compile(
    r"\b(onUpdate|onChange|onScroll)\b\s*(?:\(|:)|\b(useAnimatedStyle|useDerivedValue|useFrameCallback|useAnimatedProps)\s*\("
)


def rule_js_thread(s: Source, opt: Options) -> Iterable[Finding]:
    if uses_core_animated(s):
        for m in re.finditer(r"\bAnimated\.(timing|spring|decay|event)\s*\(", s.text):
            args = call_args(s.text, m.end() - 1)
            line, col = s.pos(m.start())
            if re.search(r"useNativeDriver\s*:\s*true\b", args):
                continue
            if re.search(r"useNativeDriver\s*:\s*false\b", args):
                yield Finding(s.path, line, col, "FEEL004", "warn",
                              f"Animated.{m.group(1)} with useNativeDriver: false runs every frame on the "
                              "JS thread; use transform/opacity with the native driver, or Reanimated")
            elif not re.search(r"\buseNativeDriver\b", args):
                yield Finding(s.path, line, col, "FEEL004", "warn",
                              f"Animated.{m.group(1)} without useNativeDriver runs on the JS thread")

    seen: Set[int] = set()
    for m in FRAME_WORKLETS.finditer(s.text):
        brace = s.text.find("{", m.end())
        arrow = s.text.find("=>", m.end())
        if brace == -1 or arrow == -1 or arrow > brace or brace - m.end() > 200:
            continue
        end = match_close(s.text, brace)
        if end == -1:
            continue
        body = s.text[brace:end]
        for j in re.finditer(r"\b(runOnJS|scheduleOnRN)\s*\(", body):
            offset = brace + j.start()
            if offset in seen:
                continue
            seen.add(offset)
            line, col = s.pos(offset)
            where = m.group(1) or m.group(2)
            yield Finding(s.path, line, col, "FEEL004", "warn",
                          f"{j.group(1)} inside {where} can cross to the JS thread on every frame; "
                          "guard it so it fires once, or move the work to the end callback")


DURATION_PATTERNS = (
    r"\bduration\s*:\s*(\d+)\b(?!\s*[*/+\-.])",
    r"\.duration\(\s*(\d+)\s*\)",
    r"\banimationDuration\s*:\s*(\d+)\b(?!\s*[*/+\-.])",
)
TOKEN_FILE = re.compile(r"(^|[-_.])(motion[-_]?)?tokens?\.(t|j)sx?$", re.I)


def rule_durations(s: Source, opt: Options) -> Iterable[Finding]:
    base = os.path.basename(s.path)
    if TOKEN_FILE.search(base) or base in opt.token_basenames:
        return
    allowed = ", ".join(str(d) for d in sorted(opt.durations))
    for pattern in DURATION_PATTERNS:
        for m in re.finditer(pattern, s.text):
            value = int(m.group(1))
            if value in opt.durations:
                continue
            line, col = s.pos(m.start())
            yield Finding(s.path, line, col, "FEEL005", "info",
                          f"duration {value} is not a motion token ({allowed}); use a token")


DATA_CALL = re.compile(
    r"\buse(?:Infinite|Suspense)?Query\s*\(|\buse[A-Z]\w*Query\s*\(|\buseSWR\s*\(|(?<![\w.])fetch\s*\(|"
    r"\baxios\.\w+\s*\(|\bsupabase\s*\.|\.from\(\s*['\"]"
)
STATE_EVIDENCE = {
    "loading": r"isLoading|isPending|isFetching|\bloading\b|Skeleton|ActivityIndicator|<Suspense|Spinner|Placeholder|isRefreshing|\brefreshing\b",
    "error": r"isError|\berror\b|Error(State|View|Boundary|Banner|Message)|onRetry|\bretry\b|refetch|\bcatch\s*\(",
    "empty": r"ListEmptyComponent|Empty(State|View|List|Screen)?\b|\.length\s*===?\s*0|\.length\s*<\s*1|!\s*[\w.?]+\.length|isEmpty|\bempty\b|no results",
}


def is_screen_file(path: str, text: str) -> bool:
    if not path.endswith((".tsx", ".jsx")):
        return False
    base = os.path.basename(path)
    if base.startswith(("_", "+")) or "+api" in base:
        return False
    if re.search(r"Screen\.(t|j)sx$", base):
        return True
    parts = path.replace("\\", "/").split("/")
    return any(p in ("app", "screens", "pages") for p in parts[:-1]) and "export default" in text


def rule_screen_states(s: Source, opt: Options) -> Iterable[Finding]:
    if not is_screen_file(s.path, s.text):
        return
    call = DATA_CALL.search(s.text)
    if not call:
        return
    missing = [name for name, pattern in STATE_EVIDENCE.items() if not re.search(pattern, s.text, re.I)]
    if not missing:
        return
    line, col = s.pos(call.start())
    yield Finding(s.path, line, col, "FEEL006", "warn",
                  f"screen loads data here but shows no sign of these states: {', '.join(missing)} "
                  "(it may live in a child component)")


RULE_FUNCS = {
    "FEEL001": rule_reduced_motion,
    "FEEL002": rule_gesture_alternative,
    "FEEL003": rule_touch_target,
    "FEEL004": rule_js_thread,
    "FEEL005": rule_durations,
    "FEEL006": rule_screen_states,
}


# --------------------------------------------------------------------------
# Driver
# --------------------------------------------------------------------------

def iter_files(paths: Sequence[str], include_tests: bool) -> Iterable[str]:
    for root in paths:
        if os.path.isfile(root):
            yield root
            continue
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS and not d.startswith("."))
            for name in sorted(filenames):
                if not name.endswith(SOURCE_EXT) or name.endswith(".d.ts"):
                    continue
                if not include_tests and re.search(r"\.(test|spec)\.(t|j)sx?$", name):
                    continue
                yield os.path.join(dirpath, name)


def check_text(path: str, text: str, opt: Options) -> List[Finding]:
    s = Source(path, text)
    found: List[Finding] = []
    for rule in sorted(opt.rules):
        func = RULE_FUNCS.get(rule)
        if not func:
            continue
        for f in func(s, opt):
            if not s.ignored(f.rule, f.line):
                found.append(f)
    return sorted(found, key=lambda f: (f.line, f.col, f.rule))


def load_durations(ns: argparse.Namespace) -> Set[int]:
    values: Set[int] = set()
    if ns.durations:
        values.update(int(v) for v in ns.durations.split(",") if v.strip())
    for path in ns.tokens_file or []:
        with open(path, "r", encoding="utf-8") as fh:
            masked, _ = mask_comments(fh.read())
        values.update(int(v) for v in re.findall(r"(?<![\w.])\d+(?![\w.])", masked))
    return values or set(DEFAULT_DURATIONS)


def explain() -> str:
    lines = [f"feel_check {VERSION}: what each rule sees and does not see", ""]
    for rule, info in RULES.items():
        lines += [f"{rule}  {info['title']}", f"  finds:           {info['finds']}",
                  f"  misses:          {info['misses']}", f"  false positives: {info['false_positives']}", ""]
    lines += [
        "Silence a finding with a comment on the same line or the line above:",
        "  // feel-ignore FEEL003: icon sits inside a 48pt row that is the real target",
        "Silence a rule for a whole file with: // feel-ignore-file FEEL005",
    ]
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="feel_check", description=__doc__.split("\n\n")[0])
    p.add_argument("paths", nargs="*", help="files or folders to scan")
    p.add_argument("--rules", help="comma-separated rule ids to run (default: all)")
    p.add_argument("--min-target", type=float, default=DEFAULT_MIN_TARGET,
                   help=f"smallest touch target side in points (default {DEFAULT_MIN_TARGET}; use 48 for Android-first)")
    p.add_argument("--durations", help="comma-separated allowed durations in ms (default 0,120,200,320)")
    p.add_argument("--tokens-file", action="append",
                   help="read allowed durations from every integer in this file; repeatable")
    p.add_argument("--motion-hook", action="append",
                   help="name of a project hook or helper that already handles reduced motion; repeatable")
    p.add_argument("--touchable", action="append", help="extra component name to treat as a touch target; repeatable")
    p.add_argument("--include-tests", action="store_true", help="also scan *.test.* and *.spec.* files")
    p.add_argument("--fail-on", choices=("info", "warn", "never"), default="warn",
                   help="lowest severity that makes the exit code 1 (default warn)")
    p.add_argument("--json", action="store_true", help="print findings as JSON")
    p.add_argument("--explain", action="store_true", help="print what each rule finds and misses, then exit")
    p.add_argument("--version", action="version", version=VERSION)
    return p


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    ns = parser.parse_args(argv)
    if ns.explain:
        print(explain())
        return 0
    if not ns.paths:
        parser.print_usage(sys.stderr)
        print("feel_check: error: give at least one path", file=sys.stderr)
        return 2
    if ns.rules:
        unknown = [r for r in ns.rules.split(",") if r not in RULES]
        if unknown:
            print(f"feel_check: error: unknown rule {', '.join(unknown)}", file=sys.stderr)
            return 2
    for path in list(ns.paths) + list(ns.tokens_file or []):
        if not os.path.exists(path):
            print(f"feel_check: error: no such path: {path}", file=sys.stderr)
            return 2
    try:
        opt = Options(ns, load_durations(ns))
    except (OSError, ValueError) as e:
        print(f"feel_check: error: {e}", file=sys.stderr)
        return 2

    findings: List[Finding] = []
    scanned = 0
    for path in iter_files(ns.paths, ns.include_tests):
        try:
            with open(path, "r", encoding="utf-8", errors="replace") as fh:
                text = fh.read()
        except OSError as e:
            print(f"feel_check: error: cannot read {path}: {e}", file=sys.stderr)
            return 2
        scanned += 1
        findings.extend(check_text(path, text, opt))

    if ns.json:
        print(json.dumps({"version": VERSION, "files_scanned": scanned,
                          "findings": [asdict(f) for f in findings]}, indent=2))
    else:
        for f in findings:
            print(f.format())
        counts: Dict[str, int] = {}
        for f in findings:
            counts[f.rule] = counts.get(f.rule, 0) + 1
        summary = ", ".join(f"{rule} {n}" for rule, n in sorted(counts.items())) or "none"
        print(f"\nfeel_check: {scanned} files scanned, {len(findings)} findings ({summary}).")
        if scanned == 0:
            print("No source files were found. A clean result here proves nothing.")
        elif findings:
            print("Findings are places to look. Each rule has blind spots: run --explain.")
        else:
            print("No pattern matched. This does not prove the screen feels right: run the manual review.")

    if ns.fail_on == "never":
        return 0
    threshold = SEVERITY_ORDER[ns.fail_on]
    return 1 if any(SEVERITY_ORDER[f.severity] >= threshold for f in findings) else 0


if __name__ == "__main__":
    sys.exit(main())

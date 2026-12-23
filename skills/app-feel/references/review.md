# Review before "done"

A screen is done when it has been checked, not when it compiles. This is the
procedure. It takes three passes: the checker, the checklist, the captures.

## Pass 1: static checks

```bash
npx tsc --noEmit
python3 <skill>/scripts/feel_check.py src --min-target 48
```

Add the project's own names so the checker understands the code base:

```bash
python3 <skill>/scripts/feel_check.py src \
  --tokens-file src/motion/tokens.ts \
  --motion-hook useAppMotion \
  --touchable IconButton
```

Read every finding. For each one, either fix it or silence it with a reason
on the line above:

```tsx
// feel-ignore FEEL002: the parent sheet has the close button and escape action
```

What the checker cannot tell you, per rule (also in `--explain`):

| Rule | False positives | Misses |
|---|---|---|
| FEEL001 reduced motion | A file that gets its motion flag from a hook the checker does not know (pass `--motion-hook`) | Reanimated calls are trusted because their default follows the system; a file that mentions reduced motion once is trusted everywhere |
| FEEL002 gesture alternative | The alternative lives in another file | Any `onPress` within 40 lines counts, even an unrelated one |
| FEEL003 touch target | Size comes from a parent, from padding, or from a style in another file | Sizes computed at run time; custom button components unless named with `--touchable` |
| FEEL004 JS thread | A guarded call that runs once | Work hidden inside a function called from the callback |
| FEEL005 durations | A `duration:` key that is not an animation | Durations passed as variables |
| FEEL006 screen states | States handled in a child component or a shared wrapper | A state that exists but shows the wrong thing |

A clean run means no pattern matched. It does not mean the screen feels right.

## Pass 2: the checklist

Copy `assets/review-checklist.md` and fill it in for the screen. Answer each
line with yes, no, or n/a and a reason. "Not checked" is an allowed answer and
must be written down.

The lines that catch the most problems, in order:

1. Each of loading, empty, error and offline has been seen on screen, not
   just written.
2. The longest realistic text and the largest font size do not clip or
   overlap on the smallest supported phone.
3. Every gesture has been done without the gesture.
4. Every animation has been interrupted: tapped, dragged or navigated away
   from mid-flight.
5. The screen has been used with reduced motion on.
6. Nothing jumps when data arrives.
7. Back works: the header button, the edge swipe, the Android back button.
8. The keyboard does not cover the focused field or the primary button.

## Pass 3: captures

Capture evidence. A reviewer, or you in a week, should be able to see what
was checked without running the app.

### What to capture

| Capture | Why |
|---|---|
| Screenshot: content state, light | The baseline |
| Screenshot: content state, dark | Contrast and lost borders |
| Screenshot: loading, empty, error, offline | Each state exists |
| Screenshot: largest font size, smallest phone | Clipping |
| Screenshot: right-to-left | Mirroring, pinned text |
| Screenshot: tablet or landscape | Stretched layouts |
| Screenshot: keyboard open on each input | Covered fields |
| Recording: enter the screen, leave it | Transition, first-frame jank |
| Recording: each gesture, slow and as a flick | Velocity decision, settle |
| Recording: interrupt each animation | Jumps and stuck states |
| Recording: the same with reduced motion on | No travel, nothing lost |

Name files by screen and state: `plants-empty-dark.png`,
`plants-swipe-row-reduced.mp4`.

### How to force a state

- Add a development-only switch that forces each state. The demo list screen
  has Normal, Empty, Error and Offline buttons for this.
- Slow the network or add a delay to see loading and to interrupt it.
- Turn on airplane mode for offline.

### iOS Simulator

The subcommands below were confirmed in the `simctl` help text on the
machine this skill was written on. They were not run against a booted
simulator for this skill.

```bash
xcrun simctl io booted screenshot plants-light.png
xcrun simctl io booted recordVideo plants-swipe.mp4      # Ctrl-C to stop
xcrun simctl ui booted appearance dark
xcrun simctl ui booted content_size accessibility-extra-extra-extra-large
xcrun simctl ui booted content_size large                 # back to default
xcrun simctl ui booted increase_contrast enabled
```

Reduced motion on the simulator: Settings, Accessibility, Motion, Reduce
Motion. Slow animations to see ordering and overlaps: the Simulator's Debug
menu, Slow Animations. VoiceOver does not run in the simulator; use the
Accessibility Inspector from Xcode to read labels and actions, and a real
device for a full pass. (**unverified**: menu paths from memory.)

Right-to-left without changing language: in the app, call
`I18nManager.forceRTL(true)` in a development build and reload
(**unverified**).

### Android emulator

**Unverified**: `adb` was not installed on the machine this skill was written
on, so none of these were run.

```bash
adb exec-out screencap -p > plants-light.png
adb shell screenrecord /sdcard/plants-swipe.mp4          # Ctrl-C to stop
adb pull /sdcard/plants-swipe.mp4
adb shell cmd uimode night yes
adb shell settings put system font_scale 2.0
adb shell settings put global animator_duration_scale 0   # animations off
adb shell settings put global transition_animation_scale 0
adb shell settings put global window_animation_scale 0
```

Set the three animation scales back to 1 afterwards. For right-to-left, use
Developer options, Force RTL layout direction. For TalkBack use a device or
an emulator image that includes it.

### Web

A web export is a quick first look, not a replacement. It showed layout,
state logic, snap decisions and reduced-motion handling for this skill's
demo. It cannot show haptics, native transitions, the back swipe, real
multi-touch or true frame timing. Say which one you used.

## What to write in the report

Report only what you did. Use these words exactly:

- **Checked on device / simulator / browser**: with the device or browser
  named.
- **Type-checked only**: compiled, never run.
- **Not checked**: and why.

Example:

```text
Screen: Plants list
States: loading, empty, error, offline seen in the iOS simulator (forced by
  the dev switch). Partial data: not applicable.
Preset: calm. Tokens: src/motion/tokens.ts.
Gestures: swipe row (also: More button, accessibility actions),
  pull to refresh (also: refresh on focus).
Checker: 0 warnings, 1 ignore (FEEL003 on the row icon, inside a 48pt row).
Captured: 9 screenshots, 4 recordings in docs/review/plants/.
Not checked: TalkBack, tablet layout.
```

Do not write "works", "verified" or "tested" about something you did not
run. An empty log and a clean exit code are not proof that a screen is right.

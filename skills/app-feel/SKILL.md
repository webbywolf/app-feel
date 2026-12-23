---
name: app-feel
description: Build and review mobile app screens that feel finished. Covers screen states (loading, empty, error, offline, long text, large fonts, dark mode, right-to-left, small and large devices), a token-based motion system with a calm and a lively preset, touch gestures with an accessible alternative for each, and a self-review procedure with a static checker. Use when building, changing or reviewing a screen, an animation, a transition, a bottom sheet, a swipe row, a pull to refresh, an image viewer or any gesture in React Native with Expo, react-native-reanimated and react-native-gesture-handler. Also holds a shorter mapping for SwiftUI and Jetpack Compose.
license: MIT
---

# App Feel

A method for screens that feel finished: every state designed, motion from one
small token set, gestures that never trap the user, and a review before "done".

Primary stack: React Native with Expo, `react-native-reanimated`,
`react-native-gesture-handler`, `expo-haptics`, Expo Router. Native teams use
the same method with `references/native-equivalents.md`.

## When to use

- Building a new screen or component that the user touches.
- Adding or changing an animation, a transition or a gesture.
- Reviewing a screen before saying it is done.
- Auditing an existing app for feel problems.

Do not use it for visual identity (colour, type, brand). It assumes those exist.

## Before you write code

1. Read the project's installed versions. The gesture API changed between
   Gesture Handler 2 (`Gesture.Pan()`) and 3 (`usePanGesture()`), and
   Reanimated 4 moved worklet helpers to `react-native-worklets`. See
   `references/api-notes.md`. Write for the version that is installed.
2. Find the project's existing motion tokens, motion hook and house rules.
   If they exist, use them. Never add a second motion system beside the first.
3. If the project has none, copy `assets/motion/` and pick a preset with the
   project owner.

## The method

Work in this order. Each step has a reference file with the detail and code.

### 1. States before layout

List every state the screen can be in before you draw the happy one:
loading, empty, error, offline, partial data, plus long text, large fonts,
dark mode, right-to-left, small phone, tablet and foldable. Decide what the
user sees and can do in each. Then lay out touch targets, safe areas, keyboard
behaviour and thumb reach. Detail: `references/screen-anatomy.md`.

### 2. Pick one preset

| Preset | What it allows | Fits |
|---|---|---|
| calm | Timed fades and short slides. No springs. No loops. Press feedback is opacity. | Tools used many times a day, money, health, reading, dense data, quiet brands, low-end devices. |
| lively | Everything in calm, plus springs after a gesture, a slow skeleton pulse, a small press scale. | Games, social and play-first apps, direct manipulation, moments of reward. |

One app has one preset. If unsure, choose calm. Both presets use the same
durations, distances and easings, so switching does not change layout or timing
budgets. Reduced motion overrides both.

### 3. Motion from tokens

Use only token values for duration, distance and easing. Animate to explain a
change of state, place or cause. Do not animate to decorate. Every animation
must survive three questions: what does it explain, what happens when it is
interrupted, and what happens under reduced motion. Detail and code:
`references/motion.md`.

### 4. Gestures with a second way in

A gesture is a shortcut. For every gesture add a visible control or a
screen-reader action that does the same thing. Decide releases by position and
velocity together. Never fight the system back swipe or a scroll view. Detail
and code: `references/gestures.md`.

### 5. Review before "done"

Run the checker, then walk the checklist, then capture the listed screenshots
or recordings. Report what you checked and what you could not check. Detail:
`references/review.md`.

## Rules that do not bend

1. A gesture is never the only way to do something.
2. Reduced motion removes movement, scaling and loops. Short fades may stay.
3. Animate `transform` and `opacity`. Animating layout size is the exception
   and needs a reason.
4. Gesture and scroll-driven animation runs on the UI thread. No `setState`
   and no JS-thread call on every frame.
5. Any animation can be interrupted. A new touch or new state starts from the
   current value, never from the start or the end.
6. Durations, distances and easings come from tokens. No literal numbers at
   the call site.
7. Touch targets are at least 44 by 44 points on iOS and 48 by 48 dp on
   Android. Use 48 when one value must serve both.
8. Content never jumps when data arrives. Reserve the space first.
9. A loading state that can last has a way out: cancel, back or retry.
10. Do not say a screen is done without the review in step 5.

## Reference map

| You need | Read |
|---|---|
| States, touch targets, safe areas, keyboard, thumb reach, fonts, dark mode, RTL, device sizes | `references/screen-anatomy.md` |
| Tokens, presets, enter and exit, transitions, lists, skeletons, numbers, haptics, reduced motion, interruption, UI thread, dropped frames | `references/motion.md` |
| Swipe rows, paging, pull to refresh, bottom sheets, drag to dismiss, long press, pinch and pan, reorder, back swipe, scroll conflicts, velocity, accessibility | `references/gestures.md` |
| The self-review procedure, the checklist and what to capture | `references/review.md` |
| Installed versions, old and new API names, known traps, what was verified | `references/api-notes.md` |
| SwiftUI and Jetpack Compose equivalents | `references/native-equivalents.md` |

## Assets

Copy-ready TypeScript. These files are byte-identical to the sources of a demo
app that passes `tsc --noEmit` and `expo export --platform web`.

| Path | Contents | Status |
|---|---|---|
| `assets/motion/tokens.ts` | Durations, distances, easings, springs, gesture thresholds, presets | run |
| `assets/motion/MotionProvider.tsx` | Preset and reduced-motion context, `settle()`, `fade()` | run |
| `assets/motion/enterExit.ts` | `enter()`, `exit()`, `relayout()` builders | run |
| `assets/motion/haptics.ts` | Haptics by meaning | typed (no haptics on web) |
| `assets/ui/ScreenState.tsx` | Skeleton, empty, error, offline | run |
| `assets/ui/SwipeRow.tsx` | Swipe-action row with three other ways in | run |
| `assets/ui/BottomSheet.tsx` | Snap points, drag to dismiss, velocity decision | run |
| `assets/ui/ZoomableImage.tsx` | Pinch, pan, double tap, zoom buttons | run, pinch not exercised |
| `assets/ui/AnimatedNumber.tsx` | Number change in the direction of the change | run |
| `assets/ui/Button.tsx`, `assets/ui/theme.ts` | Press feedback, sizes, colours | run |
| `assets/recipes/*.tsx` | Pager, long-press menu, reorder list, sheet with scroll | typed only |
| `assets/review-checklist.md` | A checklist to fill in per screen | - |

Status words: **run** means compiled, exported for web and exercised in a
browser. **typed** means type-checked against the installed packages only.
Nothing here was run on a physical phone. Say so when you use it.

Imports between the asset files are relative (`../motion/...`, `../ui/...`).
Keep the three folders side by side, or fix the imports.

## The checker

`scripts/feel_check.py` scans a React Native project and prints findings as
`file:line:col severity RULE message`. Python 3, standard library only.

```bash
python3 scripts/feel_check.py src                     # scan
python3 scripts/feel_check.py src --min-target 48     # Android-first size
python3 scripts/feel_check.py src --tokens-file src/motion/tokens.ts
python3 scripts/feel_check.py src --motion-hook useAppMotion
python3 scripts/feel_check.py --explain               # blind spots per rule
```

| Rule | Looks for |
|---|---|
| FEEL001 | Animations that ignore reduced motion; endless loops |
| FEEL002 | Gestures with no accessible alternative nearby |
| FEEL003 | Touch targets below the minimum |
| FEEL004 | Animation work on the JS thread |
| FEEL005 | Hard-coded durations outside the token set |
| FEEL006 | Screen files that load data with no loading, empty or error state |

Exit code 0 means no finding at warn level, 1 means findings, 2 means a usage
error. FEEL005 reports at info level and does not fail the run unless you pass
`--fail-on info`.

The checker reads text with patterns. It gives false positives and it misses
things. A clean run is not proof that a screen feels right. Read `--explain`
once, and silence a checked false positive with a reason:

```tsx
// feel-ignore FEEL003: icon sits inside a 48pt row that is the real target
```

## Reporting

When you finish a screen, report in this shape:

- States covered, and any state you chose not to build, with the reason.
- Preset used and where the tokens live.
- Each gesture and its second way in.
- Checker result: the command, the counts, each ignore and its reason.
- What you ran and on what (simulator, device, browser), and what you did not.

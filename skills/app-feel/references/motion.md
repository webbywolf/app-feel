# Motion

Motion explains a change. If it does not explain one, remove it.

Status words used in this file:

- **run**: the code is in the demo app, compiled, exported for web and
  exercised in a browser.
- **typed**: type-checked against the installed packages, not run.
- **doc-checked**: read in the library documentation, not compiled here.
- **unverified**: none of the above.

Nothing in this file was run on a phone. Versions are in `api-notes.md`.
Blocks marked run are taken from the demo; some are shortened for reading.
The full, compiled text is in `assets/` and in the demo.

## Contents

1. Tokens
2. Presets: calm and lively
3. When to animate, and when not
4. Enter and exit
5. Page transitions
6. Shared-element style transitions
7. List item changes
8. Skeletons and spinners
9. Number changes
10. Haptics
11. Reduced motion
12. Interruption
13. The UI thread
14. Dropped frames

## 1. Tokens

One small set. A value that is not in the set is a bug or a new token, never a
literal at the call site. Full file: `assets/motion/tokens.ts` (**run**).

| Token | Value | Use |
|---|---|---|
| `duration.instant` | 0 ms | Press-down feedback, reduced motion |
| `duration.fast` | 120 ms | Exits, fades, press release, small state changes |
| `duration.base` | 200 ms | Enters, settles after a gesture, list re-layout |
| `duration.slow` | 320 ms | Full-screen changes, large travel |
| `distance.nudge` | 4 pt | Exit travel |
| `distance.short` | 8 pt | Enter travel, number change |
| `distance.medium` | 16 pt | Sheet or card offsets |
| `distance.long` | 32 pt | Largest decorative travel |
| `easing.enter` | ease-out cubic | Things arriving, settles |
| `easing.exit` | ease-in cubic | Things leaving |
| `easing.move` | ease-in-out cubic | Things moving from place to place on screen |
| `spring.settle` | stiffness 900, damping 120, mass 4 | Lively: settle after a gesture |
| `spring.press` | stiffness 1400, damping 90, mass 2 | Lively: press scale |
| `stagger.step` / `maxItems` | 30 ms / 6 | Lists: delay per item, capped |
| `gesture.flickVelocity` | 600 pt/s | Above this, velocity decides |
| `gesture.projection` | 0.15 s | How far ahead to project a release |
| `gesture.commitFraction` | 0.4 | Without a flick, this share of the travel commits |
| `gesture.rubberBand` | 0.35 | Resistance past a limit |

The numbers are this skill's choices. `spring.settle` equals the default
spring in the Reanimated 4 documentation (**doc-checked**). The gesture
numbers were tuned in a browser with a mouse; tune them again on a phone.

Rules for the set:

- Exits are shorter than enters. The user has already decided; do not make
  them wait.
- Bigger travel takes longer. A full-screen move uses `slow`; a checkbox uses
  `fast`.
- Nothing decorative runs longer than `slow`. If it feels too fast at 320 ms,
  the travel is too long.
- If a project already has tokens, map to them. Do not add this set beside
  another one.

## 2. Presets: calm and lively

```ts
export const presets = {
  calm:   { name: 'calm',   springs: false, loops: false, pressScale: false },
  lively: { name: 'lively', springs: true,  loops: true,  pressScale: true  },
};
```

| | calm | lively |
|---|---|---|
| Enter | Fade plus 8 pt rise, timed | Same, on a spring |
| Exit | Fade plus 4 pt, timed, fast | Same as calm |
| After a gesture | Timed ease to the target | Spring from the release velocity, overshoot clamped |
| Press | Opacity | Opacity plus scale to 0.97 |
| Skeleton | Static shapes | Slow opacity pulse |
| Page transition | Cross-fade | Platform push |
| Loops | None | Allowed while loading only |

Choose **calm** when:

- People use the app many times a day and want it out of the way.
- The content is money, health, work data or long reading.
- The brand is quiet, or the owner has said "no bounce".
- Low-end Android devices are a large share of users.

Choose **lively** when:

- The product is play-first: games, social, kids, creative tools.
- Screens are built around direct manipulation (cards, boards, canvases),
  where a spring that keeps the finger's velocity reads as physical.
- There are real moments of reward to mark.

Hard limits in both presets:

- No overshoot on anything that carries text the user is reading.
- No loop that runs while the user is trying to read or type.
- No animation on first paint of the app shell.
- Reduced motion beats the preset, always.

`MotionProvider` (**run**) turns the preset and the reduced-motion setting
into three booleans that components read: `springs`, `loops`, `pressScale`.
Each is already false when motion is reduced, so a component needs one check.

## 3. When to animate, and when not

Animate when the motion answers one of these:

| Question the user has | Motion that answers it |
|---|---|
| Did my touch register? | Press feedback on touch down |
| Where did this come from? | Enter from the direction of its source |
| Where did it go? | Exit towards where it now lives |
| What changed? | The changed item moves; the rest stay still |
| Is it still working? | Skeleton or progress |
| Can I drag this further? | Resistance at the limit |

Do not animate:

- The same thing every time on a screen people open fifty times a day. The
  tenth viewing is a delay, not a delight.
- Content the user is waiting to read. Show text at once.
- Keyboard-driven or typing-driven changes. They must feel instant.
- Several things at once that are not one group. One focal motion per moment.
- To hide slowness. Fix the slowness or show honest progress.
- Layout size (`width`, `height`, `top`, `left`, margins, padding) when a
  transform can do the job.

Order of preference: nothing, then opacity, then opacity with a short
translate, then scale. Rotation, blur and colour sweeps need a reason you can
say out loud.

## 4. Enter and exit

`assets/motion/enterExit.ts` (**run** on web as the fade path; the native
path with custom start values is **typed**):

```tsx
import Animated from 'react-native-reanimated';
import { enter, exit } from '../motion/enterExit';

<Animated.View entering={enter(motion, index)} exiting={exit(motion)}>
  ...
</Animated.View>
```

What `enter` does:

- Reduced: `FadeIn` over `duration.fast`, marked `ReduceMotion.Never` so the
  fade survives the system setting.
- Calm: `FadeInDown` starting 8 pt low, `duration.base`, `easing.enter`.
- Lively: the same start values with `.springify()` and the `settle` spring.
- `index` adds `stagger.step` per item, capped at `stagger.maxItems`, so a
  long list never takes more than 180 ms to start its last visible row.

What `exit` does: fade plus 4 pt, `duration.fast`, `easing.exit`.

Notes:

- Stagger a group once, on first appearance. Do not stagger on every
  re-render or on refresh.
- Enter from where the thing comes from. A sheet rises from the bottom. A
  toast drops from the top or rises from the bottom, matching where it sits.
- The default `FadeInDown` travels much further than 8 pt. Use
  `.withInitialValues()` to shorten it (**typed**).
- Web trap (observed, Reanimated 4.7.1 with react-native-web 0.21): an
  `entering` animation built with `withInitialValues` left its element pinned
  with `position: absolute` after finishing, so later list changes left gaps.
  The stock builders did not. The asset uses a plain fade on web for this
  reason. Custom easings on layout animations also fell back to linear on web
  with a console warning.
- Web trap (observed): a page loaded in a background tab keeps `entering`
  content hidden until the tab is shown.

## 5. Page transitions

With Expo Router's native stack, set the animation once in the layout
(**run** on web; native behaviour **doc-checked**):

```tsx
const animation = motion.reduced || motion.preset === 'calm' ? 'fade' : 'default';

<Stack screenOptions={{ animation, gestureEnabled: true }} />
```

- `animation` accepts values such as `default`, `fade`, `fade_from_bottom`,
  `slide_from_right`, `slide_from_bottom`, `none` (**doc-checked** in the
  Expo Router docs).
- Leave `gestureEnabled` on. See `gestures.md` for the back swipe.
- Push and pop are the same motion reversed. A modal rises and falls. Do not
  mix: a screen that slid in from the right must not fall off the bottom.
- Tabs switch without travel, or with a short cross-fade. A tab is a place,
  not a step.
- Do not build a custom navigator transition unless the platform one is wrong
  for the product. The platform transition tracks the back gesture for free.

## 6. Shared-element style transitions

The idea: an element that exists on both screens (a thumbnail that becomes a
header image) moves and resizes from its old frame to its new frame, so the
user sees one object, not two.

Status in Reanimated (**doc-checked**, not compiled here): the
`sharedTransitionTag` prop exists; in 4.2 to 4.7 it sits behind the
`ENABLE_SHARED_ELEMENT_TRANSITIONS` feature flag and the docs call it
experimental. The docs for the newest release say it is on by default. The
demo in this skill does not use it. Check the installed version before you
rely on it.

Rules that hold for any implementation:

- Share one element, at most two (image and title). The rest of the screen
  cross-fades.
- The shared element must have the same aspect ratio and corner shape at both
  ends, or the change must be part of the animation. A crop that snaps at the
  end ruins the effect.
- The transition must follow the back gesture. If it cannot, do not use it on
  a screen that has a back swipe.
- Reduced motion: cross-fade the screens. No travel.
- If the source row may have scrolled off screen on return, fall back to a
  fade. Never fly an element to a place that is not there.

A cheaper version that works everywhere: fade the screen in, and give the
hero image on the new screen the standard `enter` with no stagger. It reads
as "the same thing, bigger" when the image is identical and already cached.

## 7. List item changes

When one item is added, removed or moved, that item animates and its
neighbours slide to close or open the gap. Nothing else moves.

```tsx
{plants.map((plant, index) => (
  <Animated.View
    key={plant.id}
    entering={enter(motion, index)}
    exiting={exit(motion)}
    layout={relayout(motion)}
  >
    <SwipeRow ... />
  </Animated.View>
))}
```

(**run**: the demo list removes a row, closes the gap, and restores the row at
its old index on Undo.)

- Every item needs a stable `key`. An index key makes the wrong row animate.
- `relayout()` returns `LinearTransition` with `duration.base` and
  `easing.move`, or the `settle` spring in lively.
- For `Animated.FlatList`, pass the transition as `itemLayoutAnimation`
  (**doc-checked**; the demo maps rows in a `ScrollView` instead). Long lists
  must be virtualised; do not map hundreds of rows to get layout animation.
- A destructive remove needs an Undo, not a confirm dialog, when the action
  can be reversed. The demo shows a snackbar with Undo.
- Do not animate rows during the first load or a pull to refresh. Animate
  only changes the user caused or needs to notice.
- Reordering by drag: see `gestures.md`.

## 8. Skeletons and spinners

The choice is in `screen-anatomy.md` section 2. The motion rules:

- A skeleton is a still picture of the layout. Stillness is fine.
- Calm: no pulse, no shimmer. Lively: an opacity pulse between 0.5 and 1,
  640 ms each way, `easing.move`.
- Start a loop only when `motion.loops` is true, and cancel it on unmount
  (`assets/ui/ScreenState.tsx`; the static path is **run**, the pulse is
  **typed**):

```tsx
useEffect(() => {
  if (motion.loops) {
    pulse.value = withRepeat(
      withTiming(0.5, { duration: duration.slow * 2, easing: easing.move }),
      -1,
      true,
    );
  } else {
    cancelAnimation(pulse);
    pulse.value = 1;
  }
  return () => cancelAnimation(pulse);
}, [motion.loops, pulse]);
```

- Swap skeleton for content with a cross-fade over `duration.fast`, in place.
  No slide. The layout must not shift.
- A spinner is the platform one (`ActivityIndicator`). Do not draw your own
  unless the brand requires it.

## 9. Number changes

A number that changes should show that it changed and in which direction,
without making the user read moving digits.

`assets/ui/AnimatedNumber.tsx` (**run**): the old text leaves, the new text
arrives, upward for an increase and downward for a decrease. Reduced motion
and web: a short cross-fade.

```tsx
<AnimatedNumber value={total} label="Plants watered this week" />
```

- Use `fontVariant: ['tabular-nums']` so the width does not jump.
- Key the text node by the formatted value. React then swaps the node and the
  exit and enter run.
- Rapid changes: the keyed swap always ends on the latest value. In the
  browser test, a fast +10 then -1 ended on the right number with one node.
- Give the wrapper a label that includes the value, and
  `accessibilityLiveRegion="polite"`, so the change is announced once.
- Counting up through every value (0, 1, 2 ... 250) suits a one-time reveal
  of a single hero number. Cap it at `duration.slow` and skip it under reduced
  motion. Do not count up values the user is comparing or values that update
  often (**unverified**: no count-up code ships in this skill).
- Money: never animate the digits of an amount the user is about to confirm.

## 10. Haptics

A haptic says "this happened". Pair it with the moment of decision, once.

`assets/motion/haptics.ts` (**typed**; haptics do nothing on web, and no
phone was used):

| Kind | Call | When |
|---|---|---|
| `select` | `selectionAsync()` | Picker tick, toggle, snapping to a detent |
| `threshold` | `impactAsync(Light)` | A drag crossed the point where release will act |
| `commit` | `impactAsync(Medium)` | A drop, a long-press menu opening, an action done |
| `success` | `notificationAsync(Success)` | A task finished well (saved, sent, paid) |
| `warning` | `notificationAsync(Warning)` | A destructive action went through |
| `error` | `notificationAsync(Error)` | An action failed |

Rules:

- One haptic per user action. Never on a timer, never in a loop, never for
  decoration, never on scroll.
- Fire at the decision, not at the end of the animation. For a threshold,
  fire once when crossed, and not again unless the finger goes back and
  crosses again.
- From a worklet, hop to JS: `scheduleOnRN(haptic, 'commit')`. Guard it so it
  runs once, not on every frame.
- Haptics are not the only signal. Always pair with something visible.
- The system haptics setting and low-power mode can silence them. Do not
  treat a missing haptic as an error.
- Android: the Expo docs describe `performAndroidHapticsAsync` with
  `AndroidHaptics` types as the better fit for Android (**doc-checked**; the
  asset uses the cross-platform calls).
- Reduced motion does not mean reduced haptics. They are separate settings.

## 11. Reduced motion

What it means: remove travel, scale, rotation, parallax and loops. Keep state
changes visible with an instant change or a short fade.

Facts about Reanimated 4 (**doc-checked** unless marked):

- `withTiming`, `withSpring`, `withRepeat` and the layout animation builders
  take a `reduceMotion` setting. The default is `ReduceMotion.System`: when
  the system setting is on, the animation jumps to its end value.
- `ReduceMotion.Never` keeps an animation running under the system setting.
  Use it only for opacity. `ReduceMotion.Always` always skips.
- `<ReducedMotionConfig mode={...} />` changes the default for the whole app
  (**run**: the demo uses it for an in-app switch).
- `useReducedMotion()` reads the setting once at app start and does not
  update. For a live value, listen to `AccessibilityInfo` as the provider
  does.
- React Native's core `Animated` and `LayoutAnimation` do not check the
  setting. You must check it yourself.

The pattern (**run**):

```tsx
// Provider: one source of truth (shortened; see assets/motion/MotionProvider.tsx)
AccessibilityInfo.isReduceMotionEnabled().then((on) => setSystemReduced(on));
const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReduced);

// A fade that stays under reduced motion
export function fade(to: number, ms: number = duration.fast) {
  'worklet';
  return withTiming(to, { duration: ms, easing: easing.linear, reduceMotion: ReduceMotion.Never });
}
```

Per element:

| Normal | Reduced |
|---|---|
| Fade plus rise | Fade |
| Slide between pages | Cross-fade |
| Spring settle after a drag | Jump to the target |
| Press scale | Opacity |
| Skeleton pulse | Static skeleton |
| Number roll | Cross-fade |
| Auto-playing carousel, parallax | Off |
| Gesture-driven movement under the finger | Stays. The user is moving it. |

Offer an in-app switch as well when the app is motion-heavy. Some users want
less motion in one app without changing the whole phone.

## 12. Interruption

Any animation can be cut short by a touch or by new data. Three rules:

1. **Start from where it is.** On touch down, stop the running animation and
   read the current value as the start of the drag.
2. **Never queue.** A new target replaces the old one. Reanimated does this
   when you assign a new animation to the same shared value.
3. **Never block input.** No "wait until the animation ends" flags that
   swallow taps.

From the sheet (**run**, shortened: a drag that starts while the sheet is
settling picks it up mid-flight):

```tsx
onBegin: () => {
  cancelAnimation(y);        // stop the settle
  startY.value = y.value;    // continue from the current position
},
onUpdate: (e) => {
  y.value = startY.value + e.translationY;
},
```

Targets, not deltas. Buttons that step a value must step from where the value
is going, not from a half-way reading. The image viewer keeps a `goal` shared
value for this. Before that fix, two quick taps on "Zoom in" gave 1.5x instead
of 2.25x (**run**).

State changes mid-animation:

- Data arrives while a skeleton is fading: the content still appears once.
- The user leaves the screen: cancel loops in the effect cleanup.
- A row is removed while its swipe panel is closing: do not start a close
  animation on a view that is about to unmount. On web this logged an error in
  the gesture library; `SwipeRow` skips the close when `removesRow` is set
  (**run**).
- A completion callback gets `finished = false` when the animation was
  cancelled. Only unmount or navigate when `finished` is true (**run**: the
  sheet unmounts in the callback of its closing settle).

## 13. The UI thread

Reanimated runs worklets on the UI thread. An animation written as a shared
value plus `useAnimatedStyle` keeps running when the JS thread is busy.

Do:

- Hold animated state in `useSharedValue`. Read it in `useAnimatedStyle`,
  `useDerivedValue` or `useAnimatedProps`.
- Write gesture callbacks as worklets (they are by default in Gesture Handler
  with Reanimated).
- Cross to JS only at decision points, with `scheduleOnRN(fn, ...args)` from
  `react-native-worklets` (**run**). `runOnJS` is the older name and is still
  exported by Reanimated 4.7 (checked in the installed types).
- Pass plain values into worklets. The assets copy the motion flags into a
  plain `config` object for this reason.

Do not:

- Call `setState` in `onUpdate`, `onScroll` or any per-frame callback.
- Call `scheduleOnRN` or `runOnJS` on every frame. Guard it:

```tsx
onUpdate: (e) => {
  const past = e.translationX < -THRESHOLD;
  if (past !== wasPast.value) {     // only when the answer changes
    wasPast.value = past;
    if (past) scheduleOnRN(haptic, 'threshold');
  }
},
```

  (**unverified**: this exact block is not in the demo.)

- Read `sharedValue.value` during render. It is a UI-thread value.
- Use core `Animated` without `useNativeDriver: true`. With it, only
  transform and opacity can be animated; that is the right constraint anyway.

## 14. Dropped frames

A frame is 16.7 ms at 60 Hz and 8.3 ms at 120 Hz. One slow frame at the start
of a transition is what people notice.

Causes, in the order to check them:

1. Heavy JS at the moment the animation starts: a big render, JSON parsing, a
   navigation mount. Start the animation first, or defer the work until it
   ends.
2. Animating layout properties. Each frame re-runs layout. Use transforms.
3. Too many animated nodes at once. Stagger, cap the count, or animate one
   container.
4. Large images decoding during the transition. Size images to their frame and
   prefetch.
5. Shadows, blurs and overflow clipping on moving layers, mostly on Android.
6. Long lists rendered without virtualisation.
7. Debug builds. Always judge motion in a release build on a real,
   mid-range device.

How to look (**unverified**: none of these were run for this skill):

- React Native's performance monitor in the dev menu shows UI and JS frame
  rates. A JS dip with a steady UI rate means the UI-thread path is doing its
  job.
- Record the screen at the device's native rate and step through frames.
- Xcode Instruments and Android Studio's profiler give per-frame detail.

The Reanimated docs list feature flags that affect performance on the New
Architecture (for example `USE_COMMIT_HOOK_ONLY_FOR_REACT_COMMITS` and
`DISABLE_COMMIT_PAUSING_MECHANISM`) (**doc-checked**, not tried). Read the
docs for the installed version before turning any of them on.

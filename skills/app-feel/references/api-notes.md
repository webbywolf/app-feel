# API notes: versions, names, traps

Read this before writing code. It says what was checked, against what, and
how far to trust each part of this skill.

## What was checked

Installed in the demo app and used for type-checking and the web export:

| Package | Installed |
|---|---|
| expo | 58.1.5 |
| expo-router | 58.1.2 |
| expo-haptics | 58.0.8 |
| react-native | 0.88.2 |
| react | 19.3.0 |
| react-native-reanimated | 4.7.1 |
| react-native-gesture-handler | 3.3.0 |
| react-native-worklets | 0.13.3 |
| react-native-safe-area-context | 5.11.1 |
| react-native-screens | 4.31.0 |
| react-native-web | 0.21.4 |
| typescript | 6.0.3 |

These are the versions `npx expo install` chose for the SDK. Newer releases of
Reanimated (4.8.x), Gesture Handler (3.5.x) and Worklets (0.14.x) existed on
the registry on the day of the check and were not installed.

Documentation read through the Context7 documentation service:
react-native-gesture-handler, react-native-reanimated, Expo (haptics and
router), and two short look-ups for SwiftUI and Jetpack Compose. That service
serves the latest docs, which can be ahead of the installed versions. Where
the two differed, the installed type definitions were treated as the truth.

## Levels of trust

| Level | Meaning |
|---|---|
| run | Compiled, exported for web, exercised in a desktop browser at phone size with mouse and scripted pointer events |
| typed | Passes `tsc --noEmit` against the installed packages; never executed |
| doc-checked | Read in current documentation; not compiled |
| unverified | Written from general knowledge; check before relying on it |

Not done at all: a run on an iOS or Android device or simulator, a screen
reader pass, real multi-touch, haptics, right-to-left layout, large font
sizes, dark-mode rendering, a release-build frame-rate check.

## Gesture Handler 2 and 3

Version 3 adds a hook API. The version 2 builder API (`Gesture.Pan()`) and the
old component handlers are still exported in 3.3, so both styles compile.
Match what the project already uses.

| Gesture Handler 2 | Gesture Handler 3 |
|---|---|
| `Gesture.Pan()` | `usePanGesture({...})` |
| `Gesture.Pinch()` | `usePinchGesture({...})` |
| `Gesture.Tap()` | `useTapGesture({...})` |
| `Gesture.LongPress()` | `useLongPressGesture({...})` |
| `Gesture.Fling()` | `useFlingGesture({...})` |
| `Gesture.Rotation()` | `useRotationGesture({...})` |
| `Gesture.Native()` | `useNativeGesture({...})` |
| `Gesture.Simultaneous(a, b)` | `useSimultaneousGestures(a, b)` |
| `Gesture.Race(a, b)` | `useCompetingGestures(a, b)` |
| `Gesture.Exclusive(a, b)` | `useExclusiveGestures(a, b)` |
| `.onStart(fn)` | `onActivate: fn` |
| `.onEnd(fn)` | `onDeactivate: fn` |
| `.onBegin`, `.onUpdate`, `.onFinalize` | `onBegin`, `onUpdate`, `onFinalize` |
| `.activeOffsetX([a, b])` chained | `activeOffsetX: [a, b]` in the config object |
| `.simultaneousWithExternalGesture(g)` | `simultaneousWith: g` |
| `.requireExternalGestureToFail(g)` | `requireToFail: g` |
| `.blocksExternalGesture(g)` | `block: g` |
| `.enabled(bool)` | `enabled: bool` or a shared value |

The left column comes from the version 2 documentation and the migration
notes; `onStart`, `onEnd` and the three relation names were **doc-checked**,
the rest of that column is from memory (**unverified**). The right column is
**typed**: every name on the right is used in
this skill's compiled code or was found in the installed type definitions.

Pan event fields used here: `translationX/Y`, `velocityX/Y`, `changeX/Y`,
`absoluteX/Y`. Pinch: `scale`, `focalX`, `focalY`, `velocity`.

`ReanimatedSwipeable` is imported from
`react-native-gesture-handler/ReanimatedSwipeable`. Its ref has `close()`,
`openLeft()`, `openRight()` and `reset()`.

## Reanimated 3 and 4

| Topic | Note | Level |
|---|---|---|
| Worklets package | Reanimated 4 needs `react-native-worklets` installed beside it | run |
| Thread hop | `scheduleOnRN(fn, ...args)` and `scheduleOnUI` come from `react-native-worklets`. `runOnJS` is still exported by Reanimated 4.7 | run / typed |
| New Architecture | Reanimated 4 is said to support the New Architecture only | unverified |
| Reduced motion default | Animations default to `ReduceMotion.System` | doc-checked |
| `ReducedMotionConfig` | Component that sets the app-wide mode | run |
| `useReducedMotion()` | Read once at start; does not update while the app runs | doc-checked |
| Spring defaults | stiffness 900, damping 120, mass 4 in version 4 docs. Version 3 defaults were different, so a copied spring will not feel the same across the two | doc-checked |
| `useAnimatedKeyboard` | Marked deprecated in the 4.7.1 types, pointing to `react-native-keyboard-controller` | typed |
| Shared element transitions | `sharedTransitionTag`; behind `ENABLE_SHARED_ELEMENT_TRANSITIONS` in 4.2 to 4.7; the latest docs describe it as on by default | doc-checked |
| Layout animations | `entering`, `exiting`, `layout`; builders such as `FadeInDown`, `LinearTransition`; modifiers `.duration()`, `.delay()`, `.easing()`, `.springify()`, `.withInitialValues()`, `.reduceMotion()` | run / typed |
| `itemLayoutAnimation` | Layout transition for items of `Animated.FlatList` | doc-checked |

## Expo

| Topic | Note | Level |
|---|---|---|
| expo-haptics | `impactAsync(ImpactFeedbackStyle.*)`, `notificationAsync(NotificationFeedbackType.*)`, `selectionAsync()` | typed |
| Android haptics | `performAndroidHapticsAsync(AndroidHaptics.*)` is described as the better fit on Android | doc-checked |
| Expo Router stack | `animation`, `gestureEnabled`, `fullScreenGestureEnabled`, `animationMatchesGesture`, `animationDuration` | `animation` and `gestureEnabled` typed and run on web; the rest doc-checked |
| Web export | `expo export --platform web` with `"web": { "bundler": "metro", "output": "single" }` | run |

## Traps observed while building the demo

All on web (Reanimated 4.7.1, react-native-web 0.21.4). Native behaviour was
not observed.

1. `entering` built with `.withInitialValues()` left the element with
   `position: absolute` after the animation, so later list changes left gaps
   and misplaced rows. Stock builders (`FadeIn`, `FadeOut`) did not. The
   assets use stock fades on web.
2. Layout animations with a custom easing logged "Selected easing is not
   currently supported on web" and ran linear.
3. A page loaded in a hidden browser tab kept `entering` content invisible
   until the tab was shown.
4. Closing a swipe row and removing it in the same tick logged "No handler
   for tag" from Gesture Handler. Skip the close when the row is going away.
5. A button that stepped a value read the mid-animation value, so two quick
   taps did less than two steps. Keep a separate target value.
6. `create-expo-app` makes its own git repository with a first commit, and
   adds agent instruction files and a licence file to the new folder. Remove
   what you do not want before the folder goes into another repository.

## When the installed versions differ from this file

1. Trust the installed type definitions over this file and over any docs.
2. Run the type-check after copying an asset. A renamed option shows up at
   once.
3. Gesture Handler 2 projects: translate with the table above. Do not upgrade
   the library just to use these files.
4. Reanimated 3 projects: `scheduleOnRN` becomes `runOnJS(fn)(...args)`, the
   spring token needs retuning, and `ReducedMotionConfig` should be checked
   against the installed version (**unverified** for version 3).

# Gestures

A gesture is a shortcut to something the user can also do another way.

Code here is written for `react-native-gesture-handler` 3 (hook API) and
`react-native-reanimated` 4. If the project is on Gesture Handler 2, use the
name map in `api-notes.md`; the method is the same.

Status words: **run** (in the demo, exercised in a browser with pointer
events; some blocks are shortened, the full text is in `assets/`), **typed** (type-checked only), **doc-checked** (read in the docs),
**unverified**. No gesture here was run on a phone with real fingers.

## Contents

1. Five rules for every gesture
2. Setup
3. Velocity-based decisions
4. Swipe-to-action rows
5. Swipe between pages
6. Pull to refresh
7. Bottom sheets and drag to dismiss
8. Long-press menus
9. Pinch, zoom and pan
10. Drag to reorder
11. Edge-swipe back
12. Gestures inside scroll views
13. Accessibility alternatives

## 1. Five rules for every gesture

1. **A second way in.** A visible control or a screen-reader action does the
   same thing. See section 13.
2. **Follow the finger.** While the finger is down, the element tracks it
   one to one, with no easing and no lag. Animation starts at release.
3. **Decide by position and velocity together.** A slow drag past the middle
   commits. A quick flick commits from anywhere. See section 3.
4. **Be cancellable.** Dragging back before release cancels. Nothing
   irreversible happens until the finger lifts.
5. **Yield.** Do not take a touch that belongs to the system back swipe, a
   scroll view or a parent pager. Declare intent with offsets and relations.

## 2. Setup

One root view, once, above everything (**run**):

```tsx
import { GestureHandlerRootView } from 'react-native-gesture-handler';

<GestureHandlerRootView style={{ flex: 1 }}>
  <SafeAreaProvider>
    <App />
  </SafeAreaProvider>
</GestureHandlerRootView>
```

A gesture is a hook result attached with `GestureDetector` (**run**):

```tsx
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

const pan = usePanGesture({
  onBegin: () => { /* finger down: stop animations, store the start */ },
  onActivate: () => { /* the gesture is recognised */ },
  onUpdate: (e) => { /* every frame: follow the finger */ },
  onDeactivate: (e) => { /* finger up after activation: decide */ },
  onFinalize: () => { /* always runs last, also after a cancel */ },
});

<GestureDetector gesture={pan}>
  <Animated.View style={animatedStyle} />
</GestureDetector>
```

Callbacks run as worklets on the UI thread when Reanimated is installed. Use
`scheduleOnRN` from `react-native-worklets` to call JS functions from them.

Content inside a React Native `Modal` needs its own
`GestureHandlerRootView` on Android (**doc-checked** for Gesture Handler 2;
not re-checked for 3).

## 3. Velocity-based decisions

Position alone feels heavy: the user must drag past half way every time.
Velocity alone feels jumpy. Use both.

**Projection.** Ask where the element would stop if it kept going for a short
moment, then pick the resting place nearest to that point (**run**, from the
sheet):

```tsx
export function pickSnap(y: number, velocityY: number, snaps: number[], closedY: number): number {
  'worklet';
  // Where the sheet would stop if it kept moving for a short moment.
  const projected = y + velocityY * gesture.projection;   // 0.15 s
  const candidates = [...snaps, closedY];
  let best = candidates[0];
  for (const c of candidates) {
    if (Math.abs(c - projected) < Math.abs(best - projected)) best = c;
  }
  // A clear downward flick from the lowest snap always closes.
  const lowest = Math.max(...snaps);
  if (velocityY > gesture.flickVelocity && y >= lowest) return closedY;
  return best;
}
```

Browser results with this function: a small slow drag down from full returned
to full; a larger slow drag settled at half; a fast flick down closed the
sheet.

**Two-way choice** (commit or cancel), from the pager recipe (**typed**):

```tsx
const moved = (e.translationX * -dir) / width;          // share of the travel
const flick = Math.abs(e.velocityX) > gesture.flickVelocity;
const forward = flick ? e.velocityX * -dir > 0 : moved > gesture.commitFraction;
```

Rules:

- A flick in the opposite direction cancels, even past the half-way point.
- Feed the release velocity into the settle animation in the lively preset,
  so the motion continues instead of restarting (`settle(value, to, config,
  velocity)`). Calm uses a timed ease and ignores it.
- Past a limit, resist: move at a fraction of the finger
  (`gesture.rubberBand`). Do not stop dead and do not let it run free.
- Thresholds are in points and points per second. Tune on a phone. The token
  values came from mouse testing.
- When a drag crosses the point where release will act, show it (colour,
  icon, a `threshold` haptic), and undo that signal if the finger goes back.

## 4. Swipe-to-action rows

`assets/ui/SwipeRow.tsx` (**run**) wraps `ReanimatedSwipeable`:

```tsx
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

<Swipeable
  ref={ref}
  friction={1.5}
  rightThreshold={ACTION_WIDTH / 2}
  overshootRight={false}
  dragOffsetFromRight={12}          // start only on a clear horizontal move
  renderRightActions={() => <ActionButtons />}
>
  <Row />
</Swipeable>
```

Design rules:

- At most three actions per side. Past that, one "More" action opens a menu.
- Trailing side: actions on the item (archive, delete). Leading side: a quick
  toggle (mark read, pin). Mirror for right-to-left.
- A full swipe may trigger the first action only if it is reversible. A
  delete needs Undo. The demo does not implement full-swipe commit.
- Opening one row closes any other open row.
- Each action is at least 48 pt high and 88 pt wide. Use `minWidth`, not
  `width`: a fixed 88 clipped a longer label in the demo.
- Vertical scrolling must win. `dragOffsetFromRight` makes the swipe wait for
  a clear sideways move.
- Do not put swipe rows inside a horizontal pager without deciding who wins
  (section 12).

Other ways in, all in the asset (**run** for the button paths; the
screen-reader actions are **typed**, no screen reader was used):

- A visible "More" button calls `ref.current?.openRight()`.
- The buttons inside the panel are normal buttons.
- The row has `accessibilityActions` for each action and handles them in
  `onAccessibilityAction`.

Trap (observed on web): calling `close()` on a row and removing it in the
same tick logged an error from the gesture library. Skip the close when the
action removes the row.

## 5. Swipe between pages

Use the navigator or pager the project already has when one fits (tab views,
a paging `FlatList` with `pagingEnabled`). Build your own only when you need
control over the motion.

`assets/recipes/Pager.tsx` (**typed**) shows the mechanics:

- One shared value for the strip offset. Pages are laid out in a row.
- `activeOffsetX: [-12, 12]` and `failOffsetY: [-12, 12]`: the pager takes
  only clear horizontal moves, so vertical lists inside pages still scroll.
- Release: the two-way choice from section 3. First and last page resist.
- Right-to-left: the next page is on the left. Read `I18nManager.isRTL`.
- On the first page, leave the leading screen edge free for the back swipe
  (section 11).

Other ways in: a visible tab bar, segmented control or previous and next
buttons; a page indicator with `accessibilityRole="adjustable"` and
`increment` and `decrement` actions. Put the role on the indicator, not on
the container: an accessible container would hide the page content from the
screen reader. Hide off-screen pages from the screen reader.

A paged carousel also needs a position indicator (dots or "2 of 5"), and must
not auto-advance while the user is touching it or when motion is reduced.

## 6. Pull to refresh

Use the platform control. Do not rebuild it (**typed**: the demo uses
`RefreshControl`; a mouse cannot pull it on web, so it was not exercised):

```tsx
<ScrollView
  refreshControl={
    <RefreshControl
      refreshing={refreshing}
      tintColor={theme.accent}
      onRefresh={() => {
        setRefreshing(true);
        fetchPlants(mode, true);     // quiet: old content stays on screen
      }}
    />
  }
>
```

- Content stays visible during the refresh. No skeleton.
- Set `refreshing` back to false on success and on failure. A spinner that
  never stops is the usual bug.
- On failure keep the old content and say that the refresh failed.
- One haptic at most, when new data lands, and only if something changed.
- Only at the top of a vertical list. Never on a screen that does not scroll.

Other ways in: a refresh button in the header or an overflow menu, and
refreshing on focus. Screen-reader users cannot pull; some users cannot drag.

## 7. Bottom sheets and drag to dismiss

`assets/ui/BottomSheet.tsx` (**run**). One shared value `y`: 0 is fully open,
`height` is off screen. Snap points are values of `y`.

```tsx
const pan = usePanGesture({
  activeOffsetY: [-8, 8],        // vertical intent only
  failOffsetX: [-24, 24],
  onBegin: () => {
    cancelAnimation(y);           // interruption: pick it up mid-flight
    startY.value = y.value;
  },
  onUpdate: (e) => {
    const next = startY.value + e.translationY;
    const top = Math.min(...snaps);
    // Past the top limit the sheet resists instead of stopping dead.
    y.value = next < top ? top + (next - top) * gesture.rubberBand : next;
  },
  onDeactivate: (e) => {
    const target = pickSnap(y.value, e.velocityY, snaps, closedY);
    if (target === closedY) {
      scheduleOnRN(onClose);
    } else {
      scheduleOnRN(tick);            // one selection haptic at the snap
      settle(y, target, config, e.velocityY);
    }
  },
});
```

Design rules:

- Two or three snap points at most. Name them for yourself (peek, half, full).
- The scrim opacity is derived from `y`, so it tracks the finger. Do not run
  it as a separate timed animation.
- The sheet leaves room for the status bar and adds the bottom safe-area
  inset as padding.
- On wide screens cap the width and centre it.
- If the sheet holds a form, a drag must not throw away typed text without
  asking.
- Closing by state and closing by drag end in the same place: one `onClose`,
  and the parent owns `open`.
- Unmount after the closing animation finishes, in its completion callback,
  and only when `finished` is true.

The asset drags by its header only. That avoids any fight with scrolling
content in the body and is the safest default. If the whole sheet must drag
and the body scrolls, see section 12 and `assets/recipes/SheetScroll.tsx`.

Other ways in (**run** for buttons and scrim; **typed** for the rest):

- A visible Close button and a tap on the scrim.
- Android back: `BackHandler` closes the sheet first.
- `accessibilityViewIsModal` keeps the screen reader inside the sheet;
  `onAccessibilityEscape` closes it with the iOS two-finger scrub.
- Buttons for each size ("Half", "Full"), since a screen-reader user cannot
  drag to a snap point.

Full-screen drag to dismiss (photo viewers, modal cards) is the same pattern
with one snap and the closed position. Scale or fade the background as `y`
grows, and cancel when the release projects back to open.

## 8. Long-press menus

A long press is invisible. Nothing on screen says it exists. Treat it as a
shortcut for expert users and always show another way.

`assets/recipes/LongPressMenu.tsx` (**typed**):

```tsx
const longPress = useLongPressGesture({
  minDuration: 400,
  maxDistance: 10,          // a finger that moves is scrolling, not pressing
  onBegin: () => { pressed.value = fade(0.7, duration.fast); },
  onActivate: () => { scheduleOnRN(show); },
  onFinalize: () => { pressed.value = fade(1, duration.fast); },
});
```

- Give feedback as the press builds: the item dims or lifts slightly.
- Fire one `commit` haptic when the menu opens.
- The menu opens next to the item and never under the finger.
- Dismiss by tapping outside, by a Cancel item, and by the back button.
- Do not hide the only path to delete, share or edit behind a long press.
- Prefer the platform menu when the project has one available. A native menu
  brings the correct look, haptics and accessibility for free.
- `Pressable` also has `onLongPress` with `delayLongPress` (**unverified**
  here). It is simpler when you do not need press-progress feedback.

Other ways in: a visible "More" button that opens the same menu, and each
item listed as an `accessibilityActions` entry on the row.

## 9. Pinch, zoom and pan

`assets/ui/ZoomableImage.tsx` (**run** for buttons, double tap and pan while
zoomed; the two-finger pinch was not exercised and is **typed**).

Composition:

```tsx
const pinchAndPan = useSimultaneousGestures(pinch, pan);   // both at once
const all = useCompetingGestures(doubleTap, pinchAndPan);  // first to activate wins
```

Zoom about the fingers, not the centre. With the focal point `f` measured from
the frame centre and `k` the change in scale, the new offset is
`t1 = f - (f - t0) * k`:

```tsx
onUpdate: (e) => {
  const s = clamp(startScale.value * e.scale, MIN_SCALE * 0.8, MAX_SCALE * 1.25);
  const k = s / startScale.value;
  const fx = e.focalX - frame.width / 2;
  const fy = e.focalY - frame.height / 2;
  scale.value = s;
  tx.value = fx - (fx - startTx.value) * k;
  ty.value = fy - (fy - startTy.value) * k;
},
```

Rules:

- Let the scale go a little past its limits while fingers are down, then
  settle back inside on release.
- Clamp the offset so the image edge cannot leave the frame edge:
  `maxOffset = (frame * scale - frame) / 2` per axis. In the browser test the
  pan stopped at 85.85 against a limit of 85.75 at 1.5x.
- Double tap zooms in about the tap point and, when already zoomed, back out.
  In the test a double tap at the upper right gave 2.5x with the tapped point
  held in place.
- **Pan only while zoomed.** At scale 1 a drag belongs to whatever is behind:
  a pager, a scroll view, the back swipe. The asset enables the pan from a
  derived value: `enabled: zoomed`.
- On release, carry a short part of the velocity, then clamp.
- Reduced motion: the settle jumps. Following the fingers stays.

Other ways in: visible zoom in, zoom out and reset buttons, and `increment`
and `decrement` accessibility actions on the image. Text that matters must not
exist only inside a zoomable picture.

## 10. Drag to reorder

`assets/recipes/ReorderList.tsx` (**typed**) handles a short list of
equal-height rows. For long or variable-height lists use a maintained
library; auto-scroll at the edges and measuring are a lot of work to get
right.

- Start the drag from a visible handle, after a short hold
  (`activateAfterLongPress: 200`), so the list still scrolls.
- On pick-up: one `commit` haptic and a visible lift (border or shadow).
- The dragged row follows the finger. Neighbours slide with the layout
  transition. One `select` haptic on drop.
- Clamp the drag inside the list.
- Commit the new order on drop. Save it then, and restore the old order if
  the save fails.

Other ways in, and these are required: "Move up" and "Move down" buttons on
each row (or in a row menu), and the same two as accessibility actions. The
row label includes its position: "Basil, position 2 of 5".

## 11. Edge-swipe back

On iOS the user swipes from the leading edge to go back. On Android the
system back gesture starts from either side edge. Users rely on both.

- Leave `gestureEnabled` on for stack screens (**run** in the demo layout;
  native behaviour **doc-checked**). Turn it off only on a screen where going
  back loses work, and then intercept back with a confirm instead.
- Do not place a horizontal gesture so it starts at the screen edge. Keep
  about 20 to 24 pt at the leading edge free, or make your gesture wait for
  the system one.
- A horizontal pager or carousel at the edge of the screen: only the first
  page yields to back; other pages go to the previous page. The pager recipe
  shrinks its hit area on the first page (**typed**).
- A zoomable image at scale 1 must not take horizontal drags (section 9).
- Expo Router stack options that matter (**doc-checked**):
  `gestureEnabled`, `fullScreenGestureEnabled` (iOS: swipe back from anywhere,
  which will fight any horizontal gesture on that screen), and
  `animationMatchesGesture`.
- Android predictive back needs the app to route back through the system.
  Handle back with `BackHandler` only for transient layers (sheets, menus,
  selection mode) and remove the listener when the layer closes. The demo
  enables predictive back in its app config; it was not run on Android.
- Right-to-left: the back edge is the right edge.

## 12. Gestures inside scroll views

The scroll view is itself a gesture. Decide who wins before you write code.

| Situation | Decision | How |
|---|---|---|
| Horizontal swipe on a row in a vertical list | Different axes: both work | `activeOffsetX` on the pan, `failOffsetY` so vertical moves fail it fast |
| Vertical drag on a sheet that holds a scroll view | Scroll first; sheet takes over at the top | `simultaneousWith` the scroll gesture and a scroll-offset check |
| Horizontal carousel inside a horizontal pager | Inner first; outer at the inner's edge | Inner gesture blocks the outer until it fails or reaches its end |
| Drag to reorder inside a list | Hold first, then drag | `activateAfterLongPress` on a handle |
| Pinch on an image inside a scroll view | Two fingers pinch, one finger scrolls | Pan `enabled` only while zoomed |
| Tap targets inside a swipe row | Tap wins on a still finger | Small `activeOffset` on the pan so a tap never starts it |

Tools (**typed** unless noted; names checked in the installed 3.3 types):

- `activeOffsetX` / `activeOffsetY`: movement needed before the pan
  activates. `failOffsetX` / `failOffsetY`: movement that makes it give up.
  This pair declares the axis (**run** in the sheet).
- `simultaneousWith: other`: both gestures run together.
- `requireToFail: other`: wait until the other fails. Use it for single tap
  versus double tap.
- `block: other`: the other waits for this one.
- `useNativeGesture({})`: a handle for a native scroll view, so a pan can
  name it in a relation.
- `useSimultaneousGestures`, `useCompetingGestures`, `useExclusiveGestures`:
  compose gestures attached to the same view (**run** for the first two).
- `enabled` accepts a shared value, so a gesture can switch on and off
  without a re-render (**run**).

Sheet with a scrolling body (`assets/recipes/SheetScroll.tsx`, **typed**):

```tsx
const scroll = useNativeGesture({});
const pan = usePanGesture({
  simultaneousWith: scroll,
  activeOffsetY: [-8, 8],
  onUpdate: (e) => {
    // Take over only at the top of the content, and only for a downward move.
    if (!dragging.value && scrollY.value <= 0 && e.translationY > 0) dragging.value = true;
    if (dragging.value) y.value = Math.max(startY.value + e.translationY, 0);
  },
});
```

This hand-off is the hardest gesture problem in this file. It was not run.
Test it on both platforms: scroll down then up into a dismiss in one motion,
and a dismiss that starts on a button. If it is not solid, drag by the header
only.

Nested scroll views in the same direction are a design problem, not a gesture
problem. Flatten them.

## 13. Accessibility alternatives

Every gesture, with a way in that needs no gesture. A screen-reader user, a
switch user, a keyboard user and a person who cannot drag must all be able to
do the task.

| Gesture | Visible alternative | Screen-reader alternative |
|---|---|---|
| Swipe row actions | "More" button on the row | `accessibilityActions` per action |
| Swipe between pages | Tabs, segmented control, previous / next | `adjustable` role with increment / decrement |
| Pull to refresh | Refresh button or menu item | The same button |
| Drag a sheet between sizes | Size buttons or an expand button | The same buttons |
| Drag to dismiss | Close button, scrim tap, system back | `onAccessibilityEscape`, Close button |
| Long-press menu | "More" button | `accessibilityActions` per item |
| Pinch to zoom | Zoom in, zoom out, reset buttons | increment / decrement on the image |
| Double tap to zoom | The same zoom buttons | The same |
| Drag to reorder | Move up / move down buttons | "Move up" / "Move down" actions |
| Edge-swipe back | Back button in the header | System back, escape gesture |
| Swipe to delete | Delete in the row menu, with Undo | "Delete" action |

How to add custom actions (**typed**; in `SwipeRow`, `ReorderList`,
`ZoomableImage`):

```tsx
<View
  accessible
  accessibilityLabel={`${title}, ${subtitle}`}
  accessibilityActions={[
    { name: 'activate' },
    ...actions.map((a) => ({ name: a.name, label: a.label })),
  ]}
  onAccessibilityAction={(event) => {
    const action = actions.find((a) => a.name === event.nativeEvent.actionName);
    if (action) run(action);
  }}
/>
```

Also:

- Do not rely on a gesture that needs a path (drawing a shape) or two
  fingers without a single-tap alternative. WCAG 2.5.1 asks for this.
- Do not act on touch down for anything that cannot be undone. Act on
  release, so a finger that slides away cancels. WCAG 2.5.2.
- A dragging action needs a non-dragging alternative. WCAG 2.5.7.
- Announce results that are only visual: "Basil removed. Undo available."
- Test with VoiceOver and TalkBack before you call it done. This skill's code
  was not tested with either.

# Screen review: <screen name>

Answer each line: yes / no / n-a, plus a short note. "Not checked" is allowed
and must be written.

Reviewed on: <device, simulator or browser, OS version, build type>
Preset: <calm | lively>   Tokens file: <path>

## States

- [ ] First load shows a skeleton or nothing for the first 300 ms. No flash.
- [ ] Refresh keeps the old content on screen.
- [ ] Empty state says why and offers one action.
- [ ] Error state uses plain words and has Retry. Typed input survives.
- [ ] Offline shows saved content with a notice. Writes queue or are blocked with a reason.
- [ ] Partial data renders; missing parts have fixed-size placeholders.
- [ ] A late response cannot overwrite a newer one.
- [ ] Nothing jumps when data or images arrive.

## Layout

- [ ] Longest realistic text: wraps or truncates, never overlaps or pushes controls out.
- [ ] Largest font size on the smallest phone: nothing clipped.
- [ ] Dark mode: text contrast holds, lines are still visible.
- [ ] Right-to-left: layout mirrors, direction icons flip, no pinned left alignment.
- [ ] Tablet / landscape / split screen: readable width, no stretched rows.
- [ ] Safe areas: nothing under the notch, home indicator or system bars.
- [ ] Keyboard: focused field and primary action stay visible; tap on a button works first time.
- [ ] Touch targets: 44 pt (iOS) / 48 dp (Android) or more; 8 pt between neighbours.
- [ ] Primary action is within thumb reach.

## Motion

- [ ] Every duration, distance and easing comes from the token file.
- [ ] Each animation explains a change. None is decoration only.
- [ ] Exits are shorter than enters.
- [ ] Preset limits hold (calm: no springs, no loops, no press scale).
- [ ] Reduced motion on: no travel, scale or loops. Every state change is still visible.
- [ ] Each animation interrupted mid-flight (tap, drag, navigate away): no jump, no stuck state.
- [ ] Loops stop when the screen leaves and when loading ends.
- [ ] Press feedback starts on touch down.
- [ ] One haptic per action, at the moment of decision. None on scroll or in loops.
- [ ] No setState and no JS-thread call on every frame of a gesture or scroll.
- [ ] Judged in a release build on a mid-range device (or: not checked).

## Gestures

For each gesture on the screen, one line:

| Gesture | Follows finger 1:1 | Slow drag decision | Flick decision | Cancels when dragged back | Second way in (visible) | Second way in (screen reader) |
|---|---|---|---|---|---|---|
| | | | | | | |

- [ ] System back works: header button, edge swipe, Android back.
- [ ] No custom horizontal gesture starts at the screen edge.
- [ ] Vertical scrolling still works over every swipeable element.
- [ ] Nothing irreversible happens on touch down. Destructive actions have Undo or a confirm.

## Checker

Command: `python3 scripts/feel_check.py <path> ...`
Result: <n> warnings, <n> info. Ignores added, each with its reason:

-

## Captures

Folder: <path>

- [ ] Content: light, dark
- [ ] Loading, empty, error, offline
- [ ] Largest font on smallest phone
- [ ] Right-to-left
- [ ] Keyboard open
- [ ] Recording: enter and leave
- [ ] Recording: each gesture, slow and flick
- [ ] Recording: the same with reduced motion

## Not checked

List what you did not check and why.

-

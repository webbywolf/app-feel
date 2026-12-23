# app-feel

An agent skill for mobile app screens that feel finished: every state designed,
motion from one small token set, gestures that never trap the user, and a
review before anyone says "done".

It is plain Markdown plus a small checker script. It works with Claude Code and
any other agent that reads the `SKILL.md` format. The primary stack is React
Native with Expo, Reanimated and Gesture Handler; a reference file maps the
method to SwiftUI and Jetpack Compose.

## Why

Most apps look fine on the happy path and fall apart around it: a blank screen
while data loads, a bounce that fights the brand, a swipe that is the only way
to delete. `app-feel` makes the agent work in a fixed order.

| Step | What the agent does |
|---|---|
| 1. States before layout | Lists loading, empty, error, offline, long text, large fonts, dark mode, right-to-left, small and large devices, and decides what the user sees in each |
| 2. One motion preset | *Calm*: timed fades and short slides, no springs, no loops. *Lively*: adds springs after a gesture and a small press scale. Same durations, distances and easings in both |
| 3. Motion from tokens | Every animation has to explain a change, survive an interruption and survive reduced motion |
| 4. Gestures with a second way in | Every swipe, pinch or long press also has a visible control or a screen-reader action |
| 5. Review before "done" | Runs the checker, walks a checklist, reports what was and was not checked |

## What is in the box

| Path | Contents |
|---|---|
| `skills/app-feel/SKILL.md` | The method and the ten rules that do not bend |
| `skills/app-feel/references/` | Screen anatomy, motion, gestures, review, API notes (Gesture Handler 2 and 3, Reanimated 4), native equivalents |
| `skills/app-feel/assets/` | Copy-ready TypeScript: motion tokens and provider, screen states, swipe row, bottom sheet, zoomable image, animated number, button, four recipes |
| `skills/app-feel/scripts/feel_check.py` | Static checker, Python 3 standard library only |
| `examples/app-feel-demo/` | An Expo app built from the same asset files |
| `tests/app-feel/` | 27 tests with good and bad fixtures |

## Install

```sh
git clone https://github.com/webbywolf/app-feel.git
cp -r app-feel/skills/app-feel ~/.claude/skills/
```

Then ask for what you want: "build this screen with app-feel", "review this
screen for feel", "audit the app's motion".

## The checker

```sh
python3 skills/app-feel/scripts/feel_check.py path/to/your/src
python3 skills/app-feel/scripts/feel_check.py --explain    # blind spots per rule
```

| Rule | Looks for |
|---|---|
| FEEL001 | Animations that ignore reduced motion; endless loops |
| FEEL002 | Gestures with no accessible alternative nearby |
| FEEL003 | Touch targets below the minimum |
| FEEL004 | Animation work on the JS thread |
| FEEL005 | Hard-coded durations outside the token set |
| FEEL006 | Screen files that load data with no loading, empty or error state |

The checker reads text patterns. It gives false positives and it misses
things. A clean run is not proof that a screen feels right.

## Try the demo

```sh
cd examples/app-feel-demo
npm install
npx tsc --noEmit
npx expo start
```

## Tests

```sh
python3 -B -m unittest discover -s tests/app-feel
```

## What has not been verified

- The demo was run in a browser at phone size only. There was no iOS or
  Android device run, no real pinch, no haptics, no VoiceOver or TalkBack.
- Right-to-left, large fonts and dark mode were not rendered.
- The four recipes (pager, long-press menu, reorder list, sheet with scroll)
  are type-checked only.
- The SwiftUI and Compose reference was checked against documentation, not
  compiled.

Each asset file carries its own status word (`run` or `typed`) in `SKILL.md`.

## Related

- [store-ready](https://github.com/webbywolf/store-ready): store listings and screenshot sets.
- [app-shield](https://github.com/webbywolf/app-shield): a defensive security review of your own app.

## Licence

MIT. See [LICENSE](LICENSE).

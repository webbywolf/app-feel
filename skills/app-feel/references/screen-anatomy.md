# Screen anatomy and states

Design the states first. The happy screen is one state of at least six.

Status of the code here: blocks marked **run** come from the demo app and were
exercised in a browser. Some are shortened for reading; the full, compiled
text is in `assets/` and in the demo. Blocks marked **unverified** were written from memory
of the public React Native documentation and were not compiled in this skill.

## Contents

1. The state table
2. Loading
3. Empty
4. Error
5. Offline and stale
6. Partial data
7. Long text
8. Large fonts
9. Dark mode
10. Right to left
11. Small phone, tablet, foldable
12. Touch targets
13. Safe areas
14. Keyboard
15. Thumb reach

## 1. The state table

Fill this in before you write layout code. One row per state, every column.

| State | What the user sees | What the user can do | Leaves this state when |
|---|---|---|---|
| Loading (first) | Skeleton shaped like the content | Go back, cancel | Data or error arrives |
| Loading (refresh) | Old content stays, small indicator | Keep using the screen | Data or error arrives |
| Empty | One sentence why, one action | The first useful action | An item exists |
| Error | What failed, in plain words | Retry, go back | Retry succeeds |
| Offline | Saved content plus a thin notice | Read; queue or block writes | Network returns |
| Partial | What arrived; placeholders for the rest | Use what arrived | The rest arrives or fails |
| Content | The data | Everything | - |

A screen renders exactly one of loading, error, empty or content. Write it as
one chain so no two can show together (**run**; shortened from the demo list
screen, props elided):

```tsx
{phase === 'loading' ? (
  <SkeletonList />
) : phase === 'error' ? (
  <ErrorState message={error} onRetry={() => fetchPlants(mode, false)} />
) : plants.length === 0 ? (
  <EmptyState title="No plants yet" body="..." actionLabel="..." onAction={...} />
) : (
  <ScrollView>...</ScrollView>
)}
```

Late answers: when the user changes a filter while a request is in flight, the
old answer must not overwrite the new one. Tag each request and drop stale
answers (**run**):

```tsx
const request = useRef(0);

const fetchPlants = useCallback(async (nextMode: Mode, quiet: boolean) => {
  // A newer request wins. A late answer from an old one is dropped.
  const id = ++request.current;
  if (!quiet) setPhase('loading');
  try {
    const data = await load(nextMode);
    if (id !== request.current) return;
    setPlants(data);
    setPhase('ready');
  } catch (e) {
    if (id !== request.current) return;
    setError(e instanceof Error ? e.message : 'Unknown error');
    setPhase('error');
  } finally {
    if (id === request.current) setRefreshing(false);
  }
}, []);
```

## 2. Loading

- Under about 300 ms, show nothing new. A flash of skeleton is worse than a
  short wait. Delay the skeleton, or keep the previous screen until data lands.
- First load of structured content: a skeleton with the same row height,
  image size and line count as the real content. Nothing moves when data lands.
- A refresh keeps the old content on screen. Never replace content with a
  skeleton on refresh.
- An action the user started (save, send, pay): show progress on the control
  the user pressed, and disable it. A spinner in the button is correct here.
- Unknown length and no structure (a single value, a full-screen blocking
  step): a spinner is fine.
- Anything that can run longer than about 10 seconds needs text that says what
  is happening and a way out.
- Tell screen readers. Give the placeholder `accessibilityRole="progressbar"`
  and a label such as "Loading plants".

Skeleton or spinner:

| Situation | Use |
|---|---|
| List, card, profile: the shape is known | Skeleton |
| Refresh of content already on screen | Keep content; small indicator |
| Button the user just pressed | Spinner in the button |
| Short blocking step with no shape | Spinner |
| Under 300 ms | Nothing |

`assets/ui/ScreenState.tsx` has `SkeletonList` (**run**). Calm and reduced
motion: static shapes. Lively: a slow opacity pulse. No shimmer sweep in calm.

## 3. Empty

An empty screen answers three things: what belongs here, why it is empty, and
what to do next. One sentence, one primary action. Separate the cases, because
the action differs:

| Case | Message is about | Action |
|---|---|---|
| First use | What this screen will hold | Create the first item |
| Filter or search with no match | The filter, not the user | Clear the filter |
| Everything done | Success | None, or a next step |
| No permission | What is needed and why | Open the permission prompt |

Use `ListEmptyComponent` on lists so the header and pull to refresh keep
working (**unverified**: standard `FlatList` prop, not compiled here).

## 4. Error

- Say what failed in the user's words. Never show a raw exception.
- Always offer retry. Keep what the user typed.
- A failed part of the screen fails in place. One broken card does not blank
  the page.
- A failed write returns the control to its state before the press, says so,
  and offers retry. Pair it with the error haptic once.
- Mark the message `accessibilityLiveRegion="polite"` (Android) so it is
  announced. On iOS use `AccessibilityInfo.announceForAccessibility`
  (**unverified**).

## 5. Offline and stale

- Show saved content with a thin notice above it. Do not block reading.
- Writes either queue visibly ("Will send when online") or are disabled with
  the reason. Never let a write vanish.
- When the network returns, refresh quietly and remove the notice.
- If your product wants freshness labels on data, that is a product decision.
  Do not add "updated 3 hours ago" style labels on your own.

`OfflineBanner` in `assets/ui/ScreenState.tsx` is the thin notice (**run**).

## 6. Partial data

- Render what you have. Give the missing parts a placeholder of fixed size.
- A value that is unknown shows a dash, never 0 and never a blank that looks
  like a bug.
- Images: reserve the frame with a fixed aspect ratio. Fade the image in over
  `duration.fast` when it loads. Do not let the layout grow.
- Lists that page: keep a footer row for "loading more" and for "could not
  load more, retry".

## 7. Long text

Test every text slot with a string three times the expected length and with
one unbroken long word.

- Titles in rows: `numberOfLines={2}`, then truncate. The row grows; trailing
  buttons keep their size (`flex: 1` on the text, fixed size on the button).
- One-line meta text: `numberOfLines={1}`.
- Buttons: allow two lines, centre the text, keep `minHeight`. Do not shrink
  the font.
- Numbers and money: never truncate. Give them the space first and let the
  label next to them truncate.
- Translated text runs 30 to 40 percent longer than English. Do not size
  anything to the English string.

## 8. Large fonts

- Leave font scaling on. Do not set `allowFontScaling={false}` to protect a
  layout. Fix the layout.
- If one element truly cannot grow (a tab bar label), cap it with
  `maxFontSizeMultiplier` instead of turning scaling off (**unverified**).
- Use `minHeight`, not `height`, on anything that contains text.
- At the largest sizes, a row with text beside a control should stack: control
  under the text. Read the scale with `useWindowDimensions().fontScale`
  (**unverified**) and switch `flexDirection` above about 1.3.
- Check at the largest accessibility size on the smallest phone. That pair
  finds almost every clipped label.

## 9. Dark mode

- Read the scheme with `useColorScheme()` and take every colour from a theme
  object (**run**: `assets/ui/theme.ts`). No colour literals in screens.
- Dark is not inverted light. Check contrast in both: 4.5:1 for body text,
  3:1 for large text and for the edges of controls.
- Borders and thin lines often vanish in dark. Give lines their own token.
- Images with white backgrounds glare in dark. Decide per image type whether
  they keep a backing or go transparent. That is a product rule: ask.
- Set the status bar style from the theme.

## 10. Right to left

- Use logical style names: `marginStart`, `paddingEnd`, `start`, `end`,
  `borderStartWidth`. Avoid `left` and `right` except for things that are
  physically sided (**unverified**: names from the React Native docs).
- `flexDirection: 'row'` mirrors on its own. Do not reverse it by hand.
- Mirror direction icons (back, next, chevrons). Do not mirror clocks, media
  controls, or logos.
- Horizontal gestures mirror too. "Swipe towards the trailing edge" is the
  rule, and the action panel sits at the trailing edge. The pager recipe reads
  `I18nManager.isRTL` for this (**typed**).
- Text alignment: prefer the default. `textAlign: 'left'` pins text to the
  wrong side in RTL.
- The system back swipe starts from the right edge in RTL. Keep that edge free.

## 11. Small phone, tablet, foldable

- Take sizes from `useWindowDimensions()`. It updates on rotation, split
  screen and fold. Do not read the size once at module load.
- Smallest target: about 320 points wide. Nothing may need horizontal scroll.
- Wide screens: cap the reading column (the demo uses `maxWidth: 640`,
  centred). Sheets and dialogs get a max width as well. Lists become grids or
  gain a detail pane above about 600 points of width.
- Foldables and split screen change the window while the app runs. State and
  scroll position must survive. Do not lock orientation to dodge the work.
- A bottom sheet on a tablet is a centred or side panel, not a full-width slab.

## 12. Touch targets

| Platform | Minimum | Source |
|---|---|---|
| iOS | 44 x 44 pt | Apple Human Interface Guidelines |
| Android | 48 x 48 dp | Material Design |
| Web content | 24 x 24 CSS px minimum, 44 x 44 preferred | WCAG 2.2, 2.5.8 and 2.5.5 |

These numbers are quoted from the platform guidelines from memory. They were
not re-fetched for this skill.

- Use 48 when one value serves both platforms.
- A small icon gets a large target: size the pressable, or add `hitSlop`.
  `hitSlop` does not reach outside the parent's bounds on Android
  (**unverified**), so prefer real size.
- Keep 8 points or more between neighbouring targets.
- Destructive targets sit away from frequent ones.
- Feedback starts on touch down (`onPressIn`), not on release. The demo
  `Button` does this (**run**).

## 13. Safe areas

- Wrap the app in `SafeAreaProvider`. Read insets with `useSafeAreaInsets()`
  from `react-native-safe-area-context` (**run** in the demo).
- Apply insets as padding on the scroll content, not as margin on the scroll
  view. Content should scroll under the bars and still end clear of them:
  `contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}`.
- Anything pinned to the bottom (a button bar, a snackbar, a sheet) adds
  `insets.bottom` itself.
- Full-bleed media may go under the status bar. Text and controls may not.
- Landscape has side insets. Check one landscape capture on a notched phone.

## 14. Keyboard

- The focused field and the primary action stay visible above the keyboard.
- Scroll views that hold inputs: `keyboardShouldPersistTaps="handled"` so a
  tap on a button works on the first tap, and `keyboardDismissMode` set to
  `interactive` (iOS) or `on-drag` (**unverified**: standard props).
- iOS scroll views can inset themselves with
  `automaticallyAdjustKeyboardInsets` (**unverified**).
- `KeyboardAvoidingView` needs a different `behavior` per platform and breaks
  easily inside nested navigators. Test both platforms (**unverified**).
- Reanimated's `useAnimatedKeyboard` is marked deprecated in the installed
  4.7.1 type definitions, which point to `react-native-keyboard-controller`.
  That library's API was not checked for this skill.
- Set `returnKeyType`, `autoComplete`, `textContentType`, and move focus to
  the next field on submit. The last field submits the form.
- A bottom sheet with an input must move up with the keyboard. Test it. This
  is the most common broken state in sheets.

## 15. Thumb reach

- The lower two thirds of the screen is easy to reach with one hand. The top
  corners are hard.
- Put the primary action low: a bottom bar, a button above the safe area, the
  bottom of a sheet.
- Put destructive and rare actions high or behind a menu.
- Do not put the only way back in the top-left corner. Keep the system back
  gesture working (see `gestures.md`).
- Long forms: a sticky primary button at the bottom, above the keyboard.

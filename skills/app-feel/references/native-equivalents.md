# SwiftUI and Jetpack Compose equivalents

The method in this skill does not depend on React Native. This file maps each
part to the native toolkits.

**Trust level: low.** No Swift or Kotlin in this file was compiled or run.
Six items were looked up in current documentation and are marked
**doc-checked**. Everything else is **unverified**: written from general
knowledge of the platforms. API names and availability change between OS and
library versions. Check each one against the documentation for the project's
deployment target before use.

## Tokens and presets

Keep the same token names and values (`fast 120`, `base 200`, `slow 320`,
distances 4 / 8 / 16 / 32) so designers and both code bases share one
vocabulary.

SwiftUI (**unverified**):

```swift
enum Motion {
    static let fast = 0.12, base = 0.20, slow = 0.32
    static func settle(lively: Bool) -> Animation {
        lively ? .spring(response: 0.3, dampingFraction: 1.0) : .easeOut(duration: base)
    }
}
```

Compose (**unverified**):

```kotlin
object Motion {
    const val Fast = 120; const val Base = 200; const val Slow = 320
    fun <T> settle(lively: Boolean): FiniteAnimationSpec<T> =
        if (lively) spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMedium)
        else tween(Base, easing = LinearOutSlowInEasing)
}
```

Calm uses the timed specs only. Lively may use the springs. The spring numbers
above are placeholders; tune them on a device.

## Map

| Topic | React Native (this skill) | SwiftUI | Jetpack Compose |
|---|---|---|---|
| Reduced motion | `AccessibilityInfo`, `ReducedMotionConfig` | `@Environment(\.accessibilityReduceMotion)` | No single flag. Read the system animator duration scale; 0 means animations are off |
| Timed animation | `withTiming` | `withAnimation(.easeOut(duration:))`, `.animation(_:value:)` | `animate*AsState(animationSpec = tween(...))` |
| Spring | `withSpring` | `.spring(response:dampingFraction:)` | `spring(dampingRatio, stiffness)` |
| Enter and exit | `entering`, `exiting` | `.transition(.opacity.combined(with: .offset(y: 8)))` | `AnimatedVisibility(enter = fadeIn() + slideInVertically { 8 }, exit = fadeOut())` |
| List item changes | `layout={LinearTransition}` | `List` / `ForEach` with stable ids inside `withAnimation` | `Modifier.animateItem()` with item keys (**doc-checked**) |
| Number change | Keyed text swap | `.contentTransition(.numericText(value:))` | `AnimatedContent(targetState = count)` with a `transitionSpec` (**doc-checked**) |
| Shared element | `sharedTransitionTag` | `matchedGeometryEffect`; zoom navigation transition on newer OS versions | `SharedTransitionLayout` with `sharedElement` |
| Skeleton | Static or pulsing views | `.redacted(reason: .placeholder)` | Placeholder boxes; no built-in |
| Haptics | `expo-haptics` | `.sensoryFeedback(_:trigger:)`, or `UIImpactFeedbackGenerator` | `LocalHapticFeedback.current.performHapticFeedback(...)` |
| Safe areas | `useSafeAreaInsets` | Respected by default; `.safeAreaInset(edge:)`, `.ignoresSafeArea()` | `WindowInsets.safeDrawing`, `Modifier.windowInsetsPadding`, `Scaffold` padding |
| Keyboard | See `screen-anatomy.md` | Avoided by default; `.scrollDismissesKeyboard(.interactively)` | `Modifier.imePadding()` |
| Touch target | `MIN_TARGET` | 44 pt: `.frame(minWidth: 44, minHeight: 44)`, `.contentShape(Rectangle())` | 48 dp: `Modifier.minimumInteractiveComponentSize()` |
| Dark mode | `useColorScheme` | `@Environment(\.colorScheme)`, asset colours | `isSystemInDarkTheme()`, `MaterialTheme.colorScheme` |
| Right to left | `start` / `end` style names | `.leading` / `.trailing`; `@Environment(\.layoutDirection)` | `start` / `end` paddings; `LocalLayoutDirection` |
| Large fonts | Font scaling on | Text styles and `@ScaledMetric`; `@Environment(\.dynamicTypeSize)` | `sp` units; `LocalDensity.current.fontScale` |
| Window size | `useWindowDimensions` | Size classes, `ViewThatFits`, `GeometryReader` | Window size classes |

## Gestures

| Gesture | SwiftUI | Jetpack Compose |
|---|---|---|
| Swipe row actions | `.swipeActions(edge:allowsFullSwipe:content:)` on a `List` row (**doc-checked**: defaults are `.trailing` and `true`) | `SwipeToDismissBox`, or `Modifier.anchoredDraggable` for a revealed panel |
| Swipe between pages | `TabView` with `.tabViewStyle(.page)`, or a paging `ScrollView` | `HorizontalPager` |
| Pull to refresh | `.refreshable { await reload() }` | `PullToRefreshBox(isRefreshing, onRefresh)` |
| Bottom sheet with snaps | `.sheet` with `.presentationDetents([.medium, .large])` | `ModalBottomSheet`; custom snaps with `AnchoredDraggableState` (**doc-checked**: the state and the `anchoredDraggable` modifier exist) |
| Drag to dismiss | Built into `.sheet`; `.interactiveDismissDisabled()` to block it | Built into `ModalBottomSheet` |
| Long-press menu | `.contextMenu { ... }` | `DropdownMenu` opened from `combinedClickable(onLongClick = ...)` |
| Pinch and pan | `MagnifyGesture` with `.simultaneously(with: DragGesture())` | `Modifier.transformable(state)` or `detectTransformGestures` |
| Drag to reorder | `.onMove` on `ForEach` in a `List` with edit mode | No built-in for lazy lists; a library or custom drag with `animateItem()` |
| Back swipe | Provided by `NavigationStack`; hiding the back button can disable it | System predictive back; `BackHandler` / `PredictiveBackHandler` for transient layers |
| Scroll conflicts | `.simultaneousGesture`, `.highPriorityGesture`; minimum distance on `DragGesture` | `nestedScroll` connection; direction locking in pointer input |

Prefer the built-in components in the left-hand cells. They bring the system
look, the velocity behaviour, the haptics and most of the accessibility for
free. Build custom gestures only where the built-in one cannot do the job.

## Accessibility alternatives

The rule is the same: every gesture has a second way in.

- SwiftUI: `.accessibilityAction(named:) { ... }` adds a named action
  (**doc-checked**: available from iOS 16 with a localized name).
  `.accessibilityAdjustableAction` handles increment and decrement.
  `.swipeActions` and `.contextMenu` are exposed to VoiceOver as actions by
  the system (**unverified**).
- Compose: `Modifier.semantics { customActions = listOf(CustomAccessibilityAction("Delete") { ...; true }) }`
  (**unverified**). `SwipeToDismissBox` does not add an action on its own;
  add one.

## Reduced motion detail

SwiftUI (**unverified**):

```swift
@Environment(\.accessibilityReduceMotion) private var reduceMotion

content
    .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 8)))
    .animation(reduceMotion ? .linear(duration: Motion.fast) : Motion.settle(lively: lively), value: shown)
```

Compose (**unverified**):

```kotlin
val scale = Settings.Global.getFloat(
    LocalContext.current.contentResolver,
    Settings.Global.ANIMATOR_DURATION_SCALE, 1f,
)
val reduced = scale == 0f
```

Compose animations already follow the system duration scale through the
motion duration scale of the coroutine context, so a scale of 0 makes them
jump. Use the flag to swap travel for a fade where a jump would lose meaning.

## Interruption and threads

- SwiftUI animations retarget from the current value when the state changes
  mid-flight. Drive drags with `@GestureState` or a state updated in
  `onChanged`, and animate only in `onEnded`.
- Compose: `Animatable` cancels the running animation when a new `animateTo`
  or `snapTo` starts. Call `snapTo` during the drag and `animateTo` with the
  release velocity at the end. `AnchoredDraggableState` does this for you.
- Both toolkits run these animations off the main application logic by
  design. The remaining risk is heavy work in the body or composition during
  the animation. Keep state reads narrow so only the moving part recomposes
  or re-evaluates.

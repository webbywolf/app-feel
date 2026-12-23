# app-feel demo

A small Expo app (TypeScript, Expo Router) that shows the patterns from the
`app-feel` skill with invented plant-care content.

| Screen | Shows |
|---|---|
| Home | Preset switch (calm / lively), in-app reduced-motion switch |
| Plants | Swipe-action rows, loading / empty / error / offline states, remove with Undo, pull to refresh |
| Plant | A page transition per preset, staggered enter |
| Bottom sheet | Snap points, drag to dismiss, velocity decision, non-drag controls |
| Garden plan | Pinch, pan, double tap, zoom buttons |
| Numbers | Animated number change |

`src/recipes/` holds four more components that are type-checked but not
mounted on any screen.

## Run

```bash
npm install
npm run typecheck      # tsc --noEmit
npm run export:web     # expo export --platform web, writes dist/
npm run web            # local dev server in a browser
npm start              # Expo dev server for a simulator or device
```

## What was checked

The type-check and the web export pass. The web build was exercised in a
desktop browser at phone size. The app was not run on an iOS or Android
device or simulator. See `skills/app-feel/references/api-notes.md`.

The icon images in `assets/` come from the Expo project template.
`assets/garden-plan.png` was generated for this demo.

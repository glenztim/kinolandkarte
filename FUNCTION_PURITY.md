# Function Purity — Pure Functions vs. State/Side-Effect Drivers

This file sorts the internal functions of the main map components (`src/components/map/`) and hooks (`src/hooks/`) into two groups:

- **Pure functions** take input and return output, with no state writes, I/O or DOM access. They can be unit-tested by calling them directly.
- **State/side-effect drivers** change React state, refs, the DOM, the map canvas or the network. Testing them needs a rendered component or mocks.

See [FUNCTION_MAP.md](FUNCTION_MAP.md) for the full per-component trigger map.

---

## Part 1 — Pure Functions

### 1a. Already standalone (testable today)

These are top-level functions. Exporting them, or moving them to `src/lib/`, is enough to unit-test them.

| Function | Location | Input → Output |
|---|---|---|
| `formatAddress(cinema)` | [CinemaDetailView.tsx:36](src/components/map/CinemaDetailView.tsx#L36) | Street, house number, postcode, city → `"Hauptstr. 5, 10115 Berlin"`, skipping empty parts. `null` if all are empty. |
| `getFeatureTags(cinema)` | [CinemaDetailView.tsx:56](src/components/map/CinemaDetailView.tsx#L56) | Boolean format flags + `tags[]` + `is_arthouse` → deduplicated label array. |
| `getPrimaryFormat(tags)` | [CinemaDetailView.tsx:86](src/components/map/CinemaDetailView.tsx#L86) | Tag array → the first match in `PRIMARY_FORMAT_PRIORITY`, or `null`. |
| `getCategoryLabel(cinema)` | [CinemaDetailView.tsx:97](src/components/map/CinemaDetailView.tsx#L97) | Venue flags → `"Autokino"` > `"Freiluftkino"` > `"Programmkino"` > `"Kino"`. |
| `getInceptionYear(inception)` | [CinemaDetailView.tsx:105](src/components/map/CinemaDetailView.tsx#L105) | `"1957-01-01"` → `1957`; `null` or garbage → `null`. |
| `getHeritageLabel(status)` | [CinemaDetailView.tsx:117](src/components/map/CinemaDetailView.tsx#L117) | Long heritage-register text → `"Kulturdenkmal"` / `"Baudenkmal"` / unchanged. |
| `getSnapHeights(h)` *(exported)* | [MobileSheet.tsx:20](src/components/map/MobileSheet.tsx#L20) | Available px height → `{ peek, half, full }`, keeping a minimum 80 px step between snaps. |
| `referenceLabel(point)` | [MapView.tsx:73](src/components/map/MapView.tsx#L73) | `ReferencePoint` → map label text, chosen by `source`. |
| `pinSize(hovered)` | [MapView.tsx:99](src/components/map/MapView.tsx#L99) | Boolean → MapLibre zoom-interpolation expression. |
| `pageHref(page)` | [BlogPagination.tsx:19](src/components/blog/BlogPagination.tsx#L19) | `1` → `"/blog"`, `n` → `"/blog?page=n"`. Defined inside the component; hoisting it is trivial. |

**Nearly pure:** `resolveColor(value)` ([MapView.tsx:64](src/components/map/MapView.tsx#L64)) reads `getComputedStyle(document.documentElement)` when the value is a `var(--x)`. Literal colors pass straight through, but testing the CSS-variable path needs a DOM such as jsdom.

### 1b. Pure logic written inline in `useMemo` or the render body

These are pure transforms, but they live inside component bodies, so testing them means extracting them into a function first. They are listed in order of how much an extraction would pay off.

| Logic | Location | What it transforms | Worth extracting? |
|---|---|---|---|
| Pins → GeoJSON + format classification | [MapView.tsx:209](src/components/map/MapView.tsx#L209) | `CinemaMapPin[]` → `FeatureCollection` with `format` (`imax` > `analog` > `standard`) and `sortPriority` (2/1/0). | **High.** This is business logic: it decides which icon each pin gets. Also removes the `(cinema as any).has_35mm` cast. |
| `listCinemas` | [MapExplorer.tsx:177](src/components/map/MapExplorer.tsx#L177) | Filtered pins + area box + scope center → area-restricted, distance-sorted `{ cinema, distanceKm }[]`. | **High.** It is the core list ordering. Note that it composes already-tested-able lib functions (`filterByBounds`, `sortByDistance`). |
| `currentScope` | [MapExplorer.tsx:164](src/components/map/MapExplorer.tsx#L164) | `areaFilter`, `referencePoint` → center coordinates. Area centroid wins over the reference point, which wins over `null`. | **High.** The map, the list sort and the carousel all depend on this precedence rule. |
| `filteredCinemas` query suspension | [MapExplorer.tsx:145](src/components/map/MapExplorer.tsx#L145) | Passes `""` instead of the query once `isQueryResolved`. | Medium. Easy to cover in an extracted `listCinemas` test. |
| `listHeading` | [MapExplorer.tsx:198](src/components/map/MapExplorer.tsx#L198) | Area/reference state → German heading. | Low. |
| `displayedCinemaDetails` / `isLoadingDetails` | [MapExplorer.tsx:252](src/components/map/MapExplorer.tsx#L252) | `detailsResult` + `selectedCinemaId` → details or `null`, plus a loading flag. | Medium. The stale-response guard depends on this comparison. |
| `hoverGeojson` | [MapView.tsx:285](src/components/map/MapView.tsx#L285) | GeoJSON + hovered/selected ids → a subset with a `hovered` property. | Low. |
| `referenceGeojson` | [MapView.tsx:240](src/components/map/MapView.tsx#L240) | Reference point → a collection with zero or one feature. | Low. |
| `canSearchArea` | [MapView.tsx:202](src/components/map/MapView.tsx#L202) | `viewBounds`, `areaAnchor` → boolean, via `hasDriftedFrom`. | Low. The real logic is in `lib/mapBounds`. |
| Hero/gallery image selection | [CinemaDetailView.tsx:191](src/components/map/CinemaDetailView.tsx#L191) | `cinema_images` → primary image (by `is_primary`, else the first) + the remaining images. | Medium. The same "primary or first" rule is duplicated in [CuratedCarousel.tsx:59](src/components/map/CuratedCarousel.tsx#L59). |
| Thumb geometry inside `update()` | [PillScrollbar.tsx:26-33](src/components/map/PillScrollbar.tsx#L26-L33) | `scrollTop`, `scrollHeight`, `clientHeight`, track height → `{ top, height, visible }`. | Medium. The math is tricky (minimum thumb size, edge cases) and is currently tangled with the DOM reads. |
| `listHeight` | [MobileListPanel.tsx:79](src/components/map/MobileListPanel.tsx#L79) | `max(240, scrollerHeight − 32)`. | Low. |
| `todayIndex` | [CinemaOpeningHours.tsx:34](src/components/map/CinemaOpeningHours.tsx#L34) | `(getDay() + 6) % 7`. **Not pure**, because it reads the clock. Taking `now: Date` as a parameter would make it testable. | Medium. Easy to get wrong. |

---

## Part 2 — State/Side-Effect Drivers

Notation: **state** = `useState` setter; **ref** = `useRef` write (does not re-render); **parent** = calls a prop callback, so the state change happens upstream; **external** = DOM, MapLibre, network or browser API.

### 2.1 `MapExplorer` — the single owner of app state

All app-level state lives here, so these are the drivers that matter most.

#### Effects (data loading)

| Driver | Trigger | States mutated | Why |
|---|---|---|---|
| Load pins ([L108](src/components/map/MapExplorer.tsx#L108)) | Mount | `cinemas` (data), `loadError` (error message), `isLoadingCinemas` → `false` | Fills the whole map and list from `fetchMapCinemas()`. `isLoadingCinemas` starts `true` and is only turned off in `finally`, so the loading text shows until the request settles either way. A `cancelled` flag stops writes after unmount, including from the Strict Mode double-mount. |
| Load details ([L127](src/components/map/MapExplorer.tsx#L127)) | `selectedCinemaId` changes | `detailsResult` → `{ id, data }` | The result is **tagged with the id it belongs to**, instead of being paired with a separate `isLoading` flag. Loading and stale state are then derived by comparing ids, so a slow response for cinema A can never be shown while B is selected. On error it stores `data: null`, which renders the "konnte nicht geladen werden" message. |
| Load carousel images ([L230](src/components/map/MapExplorer.tsx#L230)) | `carouselIdsKey` changes | `carouselImages` (`{}` on error) | Images are fetched separately from pins, and only for the few carousel cinemas. Keying on the joined id string means a recomputed but identical carousel does not refetch. |

#### Callbacks

| Driver | Trigger | States mutated | Why |
|---|---|---|---|
| `applyReferencePoint` ([L98](src/components/map/MapExplorer.tsx#L98)) | Internal helper used by search, city pill and precise location | `areaFilter` → `null`; `overrideReferencePoint` (inside `useReferencePoint`) → new point | Choosing a new location sends the map elsewhere, so an area box drawn around the old viewport would scope the list to an unrelated region. Bundling the two writes makes it impossible to forget one. |
| `toggleSignatureTag` ([L257](src/components/map/MapExplorer.tsx#L257)) | Format pill | `activeSignatureTags` (add/remove) | Uses a functional update, so rapid clicks don't lose toggles. Re-runs `filteredCinemas`, and from there the list, the map pins and the carousel scope. |
| `togglePracticalKey` ([L263](src/components/map/MapExplorer.tsx#L263)) | "Praktische Filter" badge | `activePracticalKeys` (add/remove) | Same pattern for amenity/accessibility filters. |
| `handleSearchQueryChange` ([L272](src/components/map/MapExplorer.tsx#L272)) | Every keystroke | `searchQuery` → text; `isQueryResolved` → `false`; `geocodeError` → `null` | Typing is a live **text filter only**. Clearing `isQueryResolved` turns the text filter back on after a previous submit had suspended it. The old error is cleared because it referred to the previous text. The reference point deliberately doesn't change, so the map never jumps in the middle of a word. |
| `handleSearchSubmit` ([L281](src/components/map/MapExplorer.tsx#L281)) | Enter, arrow button, suggestion | **Local match:** `geocodeError` → `null`, `isQueryResolved` → `true`, plus `applyReferencePoint`. **Nominatim:** `isGeocoding` → `true`, then `false` around the request, then the same writes on success. **No match:** `geocodeError` → `"Ort nicht gefunden"`. **Ref:** `lastGeocodeAtRef` → `Date.now()` | Turns text into a location. `isQueryResolved = true` suspends the text filter, so cinemas near "Zugspitze" aren't hidden for not containing the word. `isGeocoding` disables the input and prevents concurrent lookups. The cooldown lives in a **ref**, not state, because it must not cause a re-render. ⚠️ A submit inside the cooldown returns without setting any state, so the user gets no feedback. |
| `handleSelectCitySuggestion` ([L336](src/components/map/MapExplorer.tsx#L336)) | Autocomplete click | `searchQuery` → city; `isQueryResolved` → `false`; `geocodeError` → `null`; then everything `handleSearchSubmit` writes | Fills the input, then submits **with the city passed directly**, because `searchQuery` hasn't updated yet within the same event. Setting `isQueryResolved` to `false` first is immediately overwritten by the submit, which sets it to `true`. |
| `handleSelectCity` ([L346](src/components/map/MapExplorer.tsx#L346)) | Popular-city pill | **Toggle off** (city already active): `overrideReferencePoint` → `null`, `areaFilter` → `null`, `searchQuery` → `""`, `geocodeError` → `null`. **Toggle on:** `geocodeError` → `null`, `searchQuery` → city, `isQueryResolved` → `true`, plus `applyReferencePoint` | Toggle-off falls back to the IP location rather than to nothing, which works because the hook stores the override separately. Toggle-on writes the city name into the search box for visibility, but marks it resolved so it doesn't act as a text filter. Toggle-off leaves `isQueryResolved` at `true`; that is harmless because the query is `""`. |
| `handleUsePreciseLocation` ([L375](src/components/map/MapExplorer.tsx#L375)) | "Genauen Standort verwenden" | `isLocating` → `true`, then `false`; `locationError` → `null` or a message. On success: `searchQuery` → `""`, `geocodeError` → `null`, plus `applyReferencePoint` with `source: "precise"` | `isLocating` disables the button during the browser permission prompt. On failure **only** `locationError` is set, so the current reference point stays exactly as it was. On success the search text is cleared because it no longer describes where the user is looking. |
| `clearAreaFilter` ([L400](src/components/map/MapExplorer.tsx#L400)) | ✕ on the area chip | `areaFilter` → `null` | Returns to the reference-point scope. |
| `handleSelectCinema` ([L404](src/components/map/MapExplorer.tsx#L404)) | Pin, list row or carousel card | `selectedCinemaId` → id; `sheetSnap` → `"full"` (mobile only) | The id change starts the details effect, and through `selectedPin` it triggers `MapView`'s `flyTo`. On mobile the detail view needs the full sheet height. |
| `clearSelection` ([L412](src/components/map/MapExplorer.tsx#L412)) | "Zurück" | `selectedCinemaId` → `null`; `sheetSnap` → `"half"` (mobile only) | Brings back the list. `"half"` keeps both the map and the list visible. |
| `handleSearchThisArea` ([L421](src/components/map/MapExplorer.tsx#L421)) | Area button in `MapView` | `areaFilter` → bounds; `selectedCinemaId` → `null` | The detail view is closed so the area-filtered list is actually visible, instead of being applied behind an open panel. |
| inline `onSearchFocus` ([L477](src/components/map/MapExplorer.tsx#L477)) | Search focus (mobile) | `sheetSnap`: `"peek"` → `"half"`, otherwise unchanged | Suggestions and results need room above the keyboard. The functional update avoids shrinking a `"full"` sheet. |
| inline `onExpandFilters` ([L478](src/components/map/MapExplorer.tsx#L478)) | "Alle Merkmale anzeigen" (mobile) | `sheetSnap` → `"full"` | The expanded filter panel is tall. |
| `setSheetSnap` passed as `onSnapChange` | Dragging the sheet handle in `MobileSheet` | `sheetSnap` | Keeps the snap as a **name**, not pixels, so it survives resizes and rotation. |

### 2.2 `MapView` — mostly imperative (MapLibre), little React state

`MapView` has only four React states: `mapLoaded`, `mapReady`, `hoveredId` and `viewBounds`. Most of its side effects mutate the MapLibre instance directly. That is deliberate: hover, pulse and camera changes run at frame rate and should not cause React re-renders.

#### React-state drivers

| Driver | Trigger | States mutated | Why |
|---|---|---|---|
| `handleMapLoad` ([L296](src/components/map/MapView.tsx#L296)) | MapLibre `load` (once) | `mapLoaded` → `true`, `mapReady` → `true`; **external:** 6 icon `addImage` calls | `mapLoaded` turns on the pulse effect, which must not start before load: per-frame style changes would stop `load` from ever firing. `mapReady` turns on the resize observer. Both are always set together, so they could be merged into one. |
| `handleMoveEnd` ([L178](src/components/map/MapView.tsx#L178)) | MapLibre `moveend` | `viewBounds` → `null` for app-driven moves, or bounds (debounced 250 ms) for user moves; **ref:** `boundsTimerRef` | `viewBounds` controls the "Diesen Bereich durchsuchen" offer. App-driven `flyTo` moves have no `originalEvent` and clear it, so the button only appears after the user has explored. The debounce combines momentum and wheel bursts into one update. |
| `handleMouseMove` ([L371](src/components/map/MapView.tsx#L371)) | Pointer over pin layers | `hoveredId` (only when it changes); **external:** canvas cursor | Feeds `hoverGeojson` (the enlarged pin) and the feature-state effect. The equality guard avoids a re-render on every mouse move. |
| `clearHover` ([L388](src/components/map/MapView.tsx#L388)) | Mouse leave, move start | `hoveredId` → `null`; **external:** cursor reset | A pan or zoom moves pins out from under the cursor, so the hover would be stale. |

#### Imperative-only drivers (no React state)

| Driver | Trigger | What it mutates | Why it doesn't use state |
|---|---|---|---|
| `handleMapClick` ([L364](src/components/map/MapView.tsx#L364)) | Pin click | **parent:** `onSelectCinema`, which sets `MapExplorer.selectedCinemaId` | Selection is app state and belongs to the parent. |
| Area button `onClick` ([L610](src/components/map/MapView.tsx#L610)) | Click | **parent:** `onSearchThisArea`, which sets `areaFilter` and `selectedCinemaId` | Same reason. |
| Timer cleanup ([L148](src/components/map/MapView.tsx#L148)) | Unmount | `clearTimeout(boundsTimerRef)` | Prevents `setViewBounds` from running after unmount. |
| `sheetHeightRef` sync ([L156](src/components/map/MapView.tsx#L156)) | `sheetHeight` changes | **ref:** `sheetHeightRef.current` | A ref lets the `flyTo` effects read the current padding **without re-running (and re-flying) on every sheet drag**. |
| Resize observer ([L166](src/components/map/MapView.tsx#L166)) | `mapReady` | **external:** `map.resize()` | The canvas size is MapLibre's concern, not React's. |
| Pulse animation ([L264](src/components/map/MapView.tsx#L264)) | `isApproximate && mapLoaded` | **external:** `setPaintProperty` on `reference-halo` every frame | A 60 fps React re-render would be wasteful. |
| Fly to selected ([L334](src/components/map/MapView.tsx#L334)) | `selectedCinema` | **external:** `flyTo`. The camera move then fires `moveend`, and `handleMoveEnd` sets `viewBounds` to `null` | Camera position stays uncontrolled; the map owns it. |
| Fly to reference ([L350](src/components/map/MapView.tsx#L350)) | `referencePoint` (skipped while a cinema is selected) | **external:** `flyTo`; same indirect `viewBounds` reset | Same. |
| Feature-state mirror ([L399](src/components/map/MapView.tsx#L399)) | `hoveredId`, `selectedId` | **external:** `setFeatureState` with `{ hover, focus }`; the cleanup resets the previous ids | Feature-state changes only paint, so they avoid re-running label placement, which a data update would do. |

### 2.3 Leaf components (local UI state only)

| Driver | Trigger | States mutated | Why |
|---|---|---|---|
| Hero `<img onError>` — [CinemaDetailView.tsx:290](src/components/map/CinemaDetailView.tsx#L290) | Remote image fails | `hasError` → `true` | Switches to `getFallbackImage` and hides the tint and the attribution, which would otherwise credit WikiData for a local stock image. |
| `handleShare` — [CinemaDetailView.tsx:218](src/components/map/CinemaDetailView.tsx#L218) | "Teilen" | *none*; **external:** `navigator.share` or the clipboard | Fire-and-forget, with errors swallowed. There is no "copied!" state, so the clipboard fallback gives no visible feedback. |
| `submit` — [CinemaSearchField.tsx:37](src/components/map/CinemaSearchField.tsx#L37) | Enter or arrow | `isFocused` → `false`; **parent:** `onSubmit` | Closes the dropdown so it doesn't cover the results. |
| Input `onFocus` / `onBlur` — [CinemaSearchField.tsx:55](src/components/map/CinemaSearchField.tsx#L55) | Focus / blur | `isFocused` → `true` / `false`; **parent:** `onFocus` (mobile raises the sheet) | `isFocused` exists only to control dropdown visibility. |
| Suggestion `onMouseDown` — [CinemaSearchField.tsx:81](src/components/map/CinemaSearchField.tsx#L81) | Suggestion click | `isFocused` → `false`; **parent:** `onSelectSuggestion` | Uses mousedown with `preventDefault` so the selection registers before blur unmounts the list. |
| "Alle Merkmale anzeigen" / `onClose` — [FilterPillsRow.tsx:93](src/components/map/FilterPillsRow.tsx#L93) | Click | `isExpanded` → `true` / `false`; **parent:** `onExpand` (open only) | Expanded or collapsed is purely presentational, so it stays local. Filter selections themselves live in the parent. |
| `goBack` / `goForward` — [CuratedCarousel.tsx:41](src/components/map/CuratedCarousel.tsx#L41) | Arrow buttons | `index` (clamped) | Drives the CSS `translateX`. ⚠️ It is never reset when `cinemas` changes, so it can point past the end of a shorter list. |
| `listRef` callback — [CinemaList.tsx:64](src/components/map/CinemaList.tsx#L64) | List mount | `scroller` → the scroll element | Kept in state rather than a ref so that `PillScrollbar` re-renders and subscribes once the element exists. |
| `update` — [PillScrollbar.tsx:23](src/components/map/PillScrollbar.tsx#L23) | Scroll, resize, first frame | `thumb` → `{ top, height, visible }` | Mirrors the native scroll position into a custom thumb for Firefox. It skips the write when the thumb is already hidden. |
| Subscribe effect — [PillScrollbar.tsx:37](src/components/map/PillScrollbar.tsx#L37) | `element`, `contentKey` | *none directly*; **external:** scroll listener, ResizeObserver, one animation frame, all of which call `update` | Wires DOM events to `update`. `contentKey` (the row count) forces a re-measure when the list length changes. |
| `onThumbPointerDown` — [PillScrollbar.tsx:50](src/components/map/PillScrollbar.tsx#L50) | Thumb drag | *none*; **external:** `element.scrollTop` and pointer capture | It writes the real scroll position, and the scroll event then updates `thumb`. So `thumb` is always derived from the real scroll position and never set directly by the drag. |
| `onTrackPointerDown` — [PillScrollbar.tsx:78](src/components/map/PillScrollbar.tsx#L78) | Track click | *none*; **external:** `element.scrollBy` | Same one-way flow. |
| `setActiveSnapPoint` — [MobileSheet.tsx:64](src/components/map/MobileSheet.tsx#L64) | Handle drag | **parent:** `onSnapChange`, which sets `MapExplorer.sheetSnap` | Vaul reports pixels, and this maps them back to a snap name. The sheet is fully controlled. |

### 2.4 Custom hooks

| Hook / driver | Trigger | States mutated | Why |
|---|---|---|---|
| `useReferencePoint`: mount effect — [useReferencePoint.ts:33](src/hooks/useReferencePoint.ts#L33) | Mount | `ipReferencePoint` (on success), `isResolved` → `true` (always) | Provides an approximate location without asking for permission. It is kept **separate** from the override so clearing a city reverts to the IP location. |
| ↳ `setReferencePointOverride` | `applyReferencePoint` | `overrideReferencePoint` → point | The exposed value is `override ?? ip`, so the override wins while it is set. |
| ↳ `clearReferencePointOverride` | City-pill toggle-off | `overrideReferencePoint` → `null` | Brings the IP location back. |
| `useElementHeight`: ref callback — [useElementHeight.ts:7](src/hooks/useElementHeight.ts#L7) | Node attach, then resize | `height` → `clientHeight` | Feeds the sheet snap math (`MapExplorer`) and the list height (`MobileListPanel`). The ref-callback cleanup disconnects the observer (React 19 pattern). |
| `useMediaQuery` — [useMediaQuery.ts](src/hooks/useMediaQuery.ts) | `matchMedia` `change` | *no `useState`*: it uses `useSyncExternalStore` | The value comes from an external store. React re-renders when it changes. The server snapshot is `null`, so the layout isn't guessed during hydration. |

---

## Summary and testing suggestions

| | Count | Notes |
|---|---|---|
| Standalone pure functions | 10 | Can be unit-tested now. Six are in `CinemaDetailView.tsx`; exporting them or moving them to `src/lib/cinemaDetails.ts` would expose them. |
| Inline pure logic | 13 | Extract the high-value ones first: pin → GeoJSON classification, `currentScope` precedence, `listCinemas`. |
| React-state drivers | ~35 | 20 of them are in `MapExplorer`, and those carry the app logic. Render it with mocked `@/lib/api/*` to test them. |
| Imperative-only drivers | 9 in `MapView`, 4 in the leaf components | Need a MapLibre mock, or are best covered by an e2e test. |

Suggested order:
1. Unit tests for the `CinemaDetailView` helpers and `getSnapHeights`. These need zero refactoring.
2. Extract `toPinFeatureCollection(cinemas)`, `resolveScope(areaFilter, referencePoint)` and `buildListRows(filtered, areaFilter, scope)` into `src/lib/`, then test them.
3. Extract `computeThumb(...)` from `PillScrollbar` and give `todayIndex` a `now: Date` parameter.
4. Optionally move `MapExplorer`'s search state (`searchQuery`, `isQueryResolved`, `isGeocoding`, `geocodeError`) into a `useReducer`. Its handlers each write the same 3–4 fields in different combinations. That is the main source of easy-to-miss partial updates, such as the leftover `isQueryResolved` on city toggle-off, and a reducer makes the transitions testable as pure functions.

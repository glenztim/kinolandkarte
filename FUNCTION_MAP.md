# Function Map — `src/components` & `src/hooks`

A map of every internal helper, effect, memo, callback and custom hook in the
interactive map UI. For each one: **what it does**, **what triggers it**, and
**its side effects** (state writes, network, DOM/GL mutation, parent callbacks).

"Pure" means no side effects — it only computes a return value.

---

## 0. Data flow at a glance

```
MapExplorer  (owns all app state; the only component that fetches)
 ├─ useMediaQuery ──► isMobile ──► picks desktop vs. mobile layout
 ├─ useElementHeight ──► availableHeight ──► MobileSheet snap px
 ├─ useReferencePoint ──► referencePoint (IP lookup or override)
 │
 ├─ MapView  (MapLibre canvas; reports clicks + "search this area" back up)
 │
 ├─ desktop: CinemaListCard ─┬─ CinemaSearchField
 │           CinemaDetailView │─ FilterPillsRow ─ ExpandedFilterPanel
 │                            ├─ CuratedCarousel ─ CinemaCarouselCard
 │                            └─ CinemaList ─ CinemaListItem, PillScrollbar
 │
 └─ mobile:  MobileSheet ─┬─ MobileListPanel  (same children as CinemaListCard)
                          └─ MobileDetailPanel ─ CinemaDetailContent
```

All children are controlled: they hold only UI-local state (focus, expanded,
carousel index, hover) and report intent via `on*` props. Every write to
cinemas, filters, search, selection, area filter, or reference point happens
in `MapExplorer`.

---

## 1. `MapExplorer` — [src/components/map/MapExplorer.tsx](src/components/map/MapExplorer.tsx)

The orchestrator. Loads data, owns filter/search/selection state, derives the
list/carousel, and wires everything to `MapView` and the side panel.

### Effects

| Effect | Trigger | What it does | Side effects |
|---|---|---|---|
| Load all pins ([L108](src/components/map/MapExplorer.tsx#L108)) | Mount (`[]`) | Calls `fetchMapCinemas()` once. | Network (Supabase). Sets `cinemas`, `loadError`, `isLoadingCinemas`. `cancelled` flag drops results after unmount. |
| Load selected details ([L127](src/components/map/MapExplorer.tsx#L127)) | `selectedCinemaId` changes (skipped when `null`) | Calls `fetchCinemaDetails(id)`. | Network. Sets `detailsResult = { id, data }` (`data: null` on error). A stale response is dropped via `cancelled`. It does not set a loading flag; loading is derived (see below). |
| Load carousel images ([L230](src/components/map/MapExplorer.tsx#L230)) | `carouselIdsKey` changes, which is a comma-joined id string, so it only re-runs when the *set of ids* changes, not on every new array identity | Calls `fetchCinemaImages(ids)`. | Network. Sets `carouselImages` (`{}` on error). |

### Memos / derived values

| Name | Recomputes on | What it computes |
|---|---|---|
| `sheetHeight` ([L52](src/components/map/MapExplorer.tsx#L52)) | every render | Mobile only: px height of the current snap via `getSnapHeights`. `undefined` on desktop. |
| `activeCityName` ([L91](src/components/map/MapExplorer.tsx#L91)) | every render | Label of the reference point if it is an `"override"`, else `null`. Drives the active city pill. |
| `filteredCinemas` ([L145](src/components/map/MapExplorer.tsx#L145)) | cinemas, query, `isQueryResolved`, tags, practical keys | `filterCinemas(...)`. The text query is **ignored once resolved** to a place, so cinemas near a geocoded place aren't hidden by the place name. |
| `currentScope` ([L164](src/components/map/MapExplorer.tsx#L164)) | `areaFilter`, `referencePoint` | The single "where are we looking" center: area-box centroid > reference point > `null`. Shared by map drift check, list sort, and carousel. |
| `listCinemas` ([L177](src/components/map/MapExplorer.tsx#L177)) | filtered, `areaFilter`, `currentScope` | Restricts to the area box (if any), then sorts by distance from `currentScope`. Returns `{ cinema, distanceKm }`. Distance is computed once here and never per row. |
| `listHeading` ([L198](src/components/map/MapExplorer.tsx#L198)) | every render | German heading for the list based on area/reference state. |
| `notabilityScores` ([L206](src/components/map/MapExplorer.tsx#L206)) | `cinemas` | `computeNotabilityScores` over the full corpus, once per load. |
| `carouselCinemas` ([L215](src/components/map/MapExplorer.tsx#L215)) | cinemas, scope, scores | `selectCuratedCarouselCinemas` around `currentScope` (falls back to Germany center). |
| `carouselIdsKey` ([L225](src/components/map/MapExplorer.tsx#L225)) | `carouselCinemas` | Stable string key for the image effect. |
| `selectedPin` ([L247](src/components/map/MapExplorer.tsx#L247)) | cinemas, selected id | The `CinemaMapPin` for the selection (fed to `MapView` for `flyTo`). |
| `displayedCinemaDetails` / `isLoadingDetails` ([L252](src/components/map/MapExplorer.tsx#L252)) | every render | Details are "loaded" only when `detailsResult.id === selectedCinemaId`. Avoids a separate loading flag and stale details flashing. |
| `citySuggestions` ([L329](src/components/map/MapExplorer.tsx#L329)) | query, cinemas | Up to 5 local city names (`suggestCityNames`). No network. |

### Callbacks (event handlers passed down)

| Function | Triggered by | What it does | Side effects |
|---|---|---|---|
| `applyReferencePoint(point)` ([L98](src/components/map/MapExplorer.tsx#L98)) | Internal: search submit, city pill, precise location | Sets a new reference-point override **and clears the area filter**, since the map is about to fly elsewhere. | `setAreaFilter(null)`, `setReferencePointOverride(point)` → `MapView` flies there. |
| `toggleSignatureTag(tag)` ([L257](src/components/map/MapExplorer.tsx#L257)) | Format pill click (`FilterPillsRow`, `ExpandedFilterPanel`) | Adds/removes tag in `activeSignatureTags`. | State write → re-filters list + map pins. |
| `togglePracticalKey(key)` ([L263](src/components/map/MapExplorer.tsx#L263)) | "Praktische Filter" badge click | Adds/removes key in `activePracticalKeys`. | State write → re-filter. |
| `handleSearchQueryChange(q)` ([L272](src/components/map/MapExplorer.tsx#L272)) | Every keystroke in `CinemaSearchField` | Updates text filter only. Never moves the map. | Sets `searchQuery`, resets `isQueryResolved=false`, clears `geocodeError`. |
| `handleSearchSubmit(override?)` ([L281](src/components/map/MapExplorer.tsx#L281)) | Enter / arrow button / suggestion click | Resolves the query to a location: **(a)** fuzzy local city match → **(b)** Nominatim `geocodeCity` (1 s cooldown via `lastGeocodeAtRef`) → **(c)** error. `override` exists because state isn't updated yet in the suggestion click event. | Possibly network (Nominatim). Sets `isGeocoding`, `geocodeError`, `isQueryResolved`; calls `applyReferencePoint`. Writes `lastGeocodeAtRef`. |
| `handleSelectCitySuggestion(name)` ([L336](src/components/map/MapExplorer.tsx#L336)) | Autocomplete item mousedown | Fills input with the city and submits immediately. | Sets query state; calls `handleSearchSubmit(name)`. |
| `handleSelectCity(city)` ([L346](src/components/map/MapExplorer.tsx#L346)) | Popular-city pill click | **Toggle:** if the city is already active, clears the override (reverts to IP location), area filter and query. Otherwise sets query to city name, marks it resolved, and applies it as reference point. | State writes; `clearReferencePointOverride` or `applyReferencePoint`. |
| `handleUsePreciseLocation()` ([L375](src/components/map/MapExplorer.tsx#L375)) | "Genauen Standort verwenden" button (desktop only) | Calls `fetchPreciseLocation()` (browser geolocation). On failure shows a German error and changes nothing else. On success it clears the query and applies the point as `source: "precise"`. | Browser permission prompt. Sets `isLocating`, `locationError`, `searchQuery`; `applyReferencePoint`. |
| `clearAreaFilter()` ([L400](src/components/map/MapExplorer.tsx#L400)) | ✕ on "Auf Kartenbereich eingegrenzt" chip | Removes the area box. | `setAreaFilter(null)`. |
| `handleSelectCinema(id)` ([L404](src/components/map/MapExplorer.tsx#L404)) | Map pin click, list row, carousel card | Selects a cinema. On mobile it also lifts the sheet to `"full"`. | Sets `selectedCinemaId` → triggers details effect + `MapView` flyTo. |
| `clearSelection()` ([L412](src/components/map/MapExplorer.tsx#L412)) | "Zurück" in detail view | Deselects. On mobile it drops the sheet to `"half"`. | State writes. |
| `handleSearchThisArea(bounds)` ([L421](src/components/map/MapExplorer.tsx#L421)) | "Diesen Bereich durchsuchen" button in `MapView` | Sets the area box and closes any open detail view so the filtered list is visible. | Sets `areaFilter`, clears `selectedCinemaId`. |
| inline `onSearchFocus` ([L477](src/components/map/MapExplorer.tsx#L477)) | Search input focus (mobile) | Lifts sheet `peek → half`, otherwise leaves it alone. | `setSheetSnap`. |
| inline `onExpandFilters` ([L478](src/components/map/MapExplorer.tsx#L478)) | "Alle Merkmale anzeigen" (mobile) | Lifts sheet to `"full"`. | `setSheetSnap`. |

---

## 2. `MapView` — [src/components/map/MapView.tsx](src/components/map/MapView.tsx)

MapLibre GL canvas (loaded via `next/dynamic`, `ssr: false`). Renders pins as
GPU symbol layers, a reference-point dot, and the "search this area" button.

### Module-level helpers

| Name | Kind | What it does | Side effects |
|---|---|---|---|
| `setWorkerCount(4)` ([L27](src/components/map/MapView.tsx#L27)) | Module side effect | Sets MapLibre's worker pool size once at import. | Global MapLibre config. |
| `resolveColor(value)` ([L64](src/components/map/MapView.tsx#L64)) | Helper, called each render | GL paint can't read CSS vars, so this resolves `"var(--x)"` via `getComputedStyle` on `<html>`. Falls back to `#42BFDD`. | Reads the DOM (no writes). |
| `referenceLabel(point)` ([L73](src/components/map/MapView.tsx#L73)) | Pure | Map label text: "Ungefährer Standort" (ip) / "Dein Standort" (precise) / the override label. | — |
| `PIN_ICON_IMAGE` ([L80](src/components/map/MapView.tsx#L80)) | GL expression constant | Picks icon `{film,imax,default}_{small,large}` by `format` property, switching to large at zoom 10. | — |
| `pinSize(hovered)` ([L99](src/components/map/MapView.tsx#L99)) | Pure | Zoom-interpolated `icon-size` expression; the hovered variant is larger. | — |

### Effects

| Effect | Trigger | What it does | Side effects |
|---|---|---|---|
| Debounce-timer cleanup ([L148](src/components/map/MapView.tsx#L148)) | Unmount | Clears any pending bounds timeout. | `clearTimeout`. |
| Sync `sheetHeightRef` ([L156](src/components/map/MapView.tsx#L156)) | `sheetHeight` changes | Mirrors the prop into a ref, so the camera effects can read the current sheet padding **without re-running on every snap change**. | Ref write. |
| Canvas resize observer ([L166](src/components/map/MapView.tsx#L166)) | `mapReady` becomes true | Observes the container with `ResizeObserver` and calls `map.resize()` on any box change. It also resizes immediately and after `document.fonts.ready`. | DOM observer; GL canvas resize. Disconnects on cleanup. |
| Reference pulse animation ([L264](src/components/map/MapView.tsx#L264)) | `isApproximate` (source `"ip"`) **and** `mapLoaded` | `requestAnimationFrame` loop that animates `reference-halo` radius + opacity over 1.5 s (GL version of `animate-ping`). Gated on `load`, because per-frame style changes would otherwise stop the map from ever reporting itself loaded. | `setPaintProperty` every frame; `cancelAnimationFrame` on cleanup. |
| Fly to selected cinema ([L334](src/components/map/MapView.tsx#L334)) | `selectedCinema` changes | `flyTo` the cinema at zoom ≥ 13, padded by the sheet height, 600 ms. | Camera move (programmatic, so `handleMoveEnd` clears the area offer). |
| Fly to reference point ([L350](src/components/map/MapView.tsx#L350)) | `referencePoint` changes | `flyTo` at zoom 11, 800 ms. **Skipped while a cinema is selected** so the two camera moves don't conflict. `selectedCinema` is deliberately left out of the deps (eslint-disabled). | Camera move. |
| Feature-state mirror ([L399](src/components/map/MapView.tsx#L399)) | `hoveredId`, `selectedId` | Sets `{hover, focus}` feature-state on the hovered pin and `{focus}` on the selected one. The cleanup resets the previous ids. Paint-only, so labels aren't re-laid out. | `map.setFeatureState`. |

### Memos

| Name | Recomputes on | What it computes |
|---|---|---|
| `geojson` ([L209](src/components/map/MapView.tsx#L209)) | `cinemas` | Pins → GeoJSON. Classifies `format` as `imax` > `analog` (70mm/35mm) > `standard`, plus `sortPriority` 2/1/0 so IMAX/analog win label collisions. |
| `referenceGeojson` ([L240](src/components/map/MapView.tsx#L240)) | `referencePoint` | 0- or 1-feature collection for the dot + label. |
| `hoverGeojson` ([L285](src/components/map/MapView.tsx#L285)) | geojson, hover, selection | Hovered + selected features only, in a separate source, so hover never touches the main source or re-runs label placement. |
| `canSearchArea` ([L202](src/components/map/MapView.tsx#L202)) | every render | True when the user has moved the map **and** the viewport drifted ≥ 35% of its radius from `areaAnchor` (`hasDriftedFrom`). |

### Event handlers

| Function | Triggered by | What it does | Side effects |
|---|---|---|---|
| `handleMoveEnd(e)` ([L178](src/components/map/MapView.tsx#L178)) | MapLibre `moveend` | Moves without `originalEvent` come from the app's own `flyTo`, so it clears `viewBounds` and hides the button. A user move debounces 250 ms, then stores the viewport bounds. | Timer; `setViewBounds`. |
| `handleMapLoad(e)` ([L296](src/components/map/MapView.tsx#L296)) | MapLibre `load` (once) | Flags map loaded/ready. Loads the 6 SVG pin icons as `Image`s, scales them by DPR × 3 for crisp textures, keeps the aspect ratio, and calls `map.addImage`. `hasImage` guard. | `setMapLoaded`, `setMapReady`; 6 image fetches; GPU texture upload. |
| `handleMapClick(e)` ([L364](src/components/map/MapView.tsx#L364)) | Click on `cinema-pins` / `cinema-pins-hover` | Reads the top feature's id. | `onSelectCinema(id)` → parent. |
| `handleMouseMove(e)` ([L371](src/components/map/MapView.tsx#L371)) | Pointer move over interactive layers | Sets the pointer cursor and `hoveredId`. It only writes state when the id actually changes. | Canvas `style.cursor`; `setHoveredId`. |
| `clearHover()` ([L388](src/components/map/MapView.tsx#L388)) | `onMouseLeave`, `onMoveStart` | Resets cursor and hover. | Canvas style; `setHoveredId(null)`. |
| inline area button `onClick` ([L610](src/components/map/MapView.tsx#L610)) | "Diesen Bereich durchsuchen" click | Sends current `viewBounds` up. | `onSearchThisArea(bounds)`. |

> Note: lines 628–746 are a commented-out legacy Leaflet implementation (`MapLibreVectorLayer`, `FlyToSelected`). None of it runs.

---

## 3. `CinemaDetailView` — [src/components/map/CinemaDetailView.tsx](src/components/map/CinemaDetailView.tsx)

Detail panel. Exports `CinemaDetailView` (desktop card) and
`CinemaDetailContent` (container-agnostic body, reused by mobile).

### Helpers (all pure)

| Function | Called from | What it does |
|---|---|---|
| `formatAddress(cinema)` ([L36](src/components/map/CinemaDetailView.tsx#L36)) | `CinemaDetailBody` render | "Street No, PLZ City", skipping empty parts; `null` if nothing. |
| `getFeatureTags(cinema)` ([L56](src/components/map/CinemaDetailView.tsx#L56)) | render | Boolean format flags (`has_imax`, `has_70mm`, … `has_laser_projection`) → labels, merged with `cinema.tags`, plus "Arthouse". Deduped via `Set`. |
| `getPrimaryFormat(tags)` ([L86](src/components/map/CinemaDetailView.tsx#L86)) | render | First tag that appears in `PRIMARY_FORMAT_PRIORITY`. This is the headline badge. |
| `getCategoryLabel(cinema)` ([L97](src/components/map/CinemaDetailView.tsx#L97)) | render | Most specific venue type: Autokino > Freiluftkino > Programmkino > Kino. |
| `getInceptionYear(inception)` ([L105](src/components/map/CinemaDetailView.tsx#L105)) | render | `"YYYY-01-01"` → year number, or `null`. |
| `getHeritageLabel(status)` ([L117](src/components/map/CinemaDetailView.tsx#L117)) | render | Shortens long heritage-register text to "Kulturdenkmal"/"Baudenkmal" for the pill (full text stays in `title`). |

### Components & handlers

| Name | Trigger | What it does | Side effects |
|---|---|---|---|
| `CinemaDetailContent` ([L152](src/components/map/CinemaDetailView.tsx#L152)) | render | Shows the loading text, the error text, or `CinemaDetailBody`. | — |
| `CinemaDetailBody` ([L176](src/components/map/CinemaDetailView.tsx#L176)) | render | Derives hero image (primary → first → fallback), gallery count, Wikipedia blurb, directions URL; renders all sections. | `useState(hasError)` for image fallback. |
| hero `<img onError>` ([L290](src/components/map/CinemaDetailView.tsx#L290)) | Remote image fails to load | Swaps to `getFallbackImage(cinema)` and drops the tint/attribution overlay. | `setHasError(true)`. |
| `handleShare()` ([L218](src/components/map/CinemaDetailView.tsx#L218)) | "Teilen" button | Uses `navigator.share` if available, else copies `location.href` to the clipboard. Cancellation and permission errors are swallowed. | Native share sheet / clipboard write. |
| `ActionButton` ([L504](src/components/map/CinemaDetailView.tsx#L504)) | render | With `href` it renders an `<a>` (new tab, except `tel:`). With `onClick` it renders a button. With neither it renders a disabled button. | — |

> `hasError` is local to `CinemaDetailBody`. It does not reset when switching cinemas unless the component remounts. In practice the loading state between selections unmounts the body, so it does reset.
>
> The module-level `FEATURE_FLAG_LABELS` record ([L45](src/components/map/CinemaDetailView.tsx#L45)) is dead code. It is shadowed by the local array inside `getFeatureTags`.

---

## 4. `MobileSheet` — [src/components/map/MobileSheet.tsx](src/components/map/MobileSheet.tsx)

Non-modal, non-dismissible Vaul drawer with three named snaps.

| Name | Kind / trigger | What it does | Side effects |
|---|---|---|---|
| `getSnapHeights(h)` ([L20](src/components/map/MobileSheet.tsx#L20)) | Exported pure helper. Called by `MapExplorer` each render and here via memo | `peek = 84px`, `half ≈ 50%`, `full = h − 56px`, keeping ≥ 80 px between snaps on short screens. | — |
| `heights` / `snapPoints` memos ([L47](src/components/map/MobileSheet.tsx#L47)) | `availableHeight` | Px values and the `"Npx"` strings Vaul expects. | — |
| Early return ([L54](src/components/map/MobileSheet.tsx#L54)) | `availableHeight === 0` | Skips mounting Vaul until the container is measured (avoids snapping to a stale height). | — |
| `setActiveSnapPoint` ([L64](src/components/map/MobileSheet.tsx#L64)) | User drags the handle | Maps Vaul's px string back to a snap name. | `onSnapChange(name)` → parent. |
| `onOpenAutoFocus` ([L72](src/components/map/MobileSheet.tsx#L72)) | Drawer open | `preventDefault()`, so the search field isn't autofocused and the keyboard doesn't pop up. | — |

---

## 5. `MobileListPanel` — [src/components/map/MobileListPanel.tsx](src/components/map/MobileListPanel.tsx)

Mobile list-mode sheet content. Peek shows the search bar only. Half and full show pills, carousel and list in one scroller.

| Name | Trigger | What it does | Side effects |
|---|---|---|---|
| `useElementHeight()` → `scrollerRef` ([L78](src/components/map/MobileListPanel.tsx#L78)) | Scroller mount / resize | Measures the scroller. | ResizeObserver (see hook). |
| `listHeight` ([L79](src/components/map/MobileListPanel.tsx#L79)) | every render | Fixed height for the virtualized list: `max(240, scroller − 32)`. | — |

Everything else is pass-through props to `CinemaSearchField`, `FilterPillsRow`, `CuratedCarousel`, `CinemaList`.

---

## 6. `CinemaListCard` — [src/components/map/CinemaListCard.tsx](src/components/map/CinemaListCard.tsx)

Desktop counterpart of `MobileListPanel`. No hooks and no internal functions; it is purely presentational. It adds two things mobile lacks: the precise-location button (label switches between idle, locating and active) and the area-filter chip with ✕ → `onClearAreaFilter`.

---

## 7. `CinemaSearchField` — [src/components/map/CinemaSearchField.tsx](src/components/map/CinemaSearchField.tsx)

Search input + autocomplete + submit arrow. Shared by desktop and mobile.

| Name | Trigger | What it does | Side effects |
|---|---|---|---|
| `isFocused` state / `showSuggestions` ([L34](src/components/map/CinemaSearchField.tsx#L34)) | focus/blur | Dropdown is visible only while focused **and** there are suggestions. | — |
| `submit()` ([L37](src/components/map/CinemaSearchField.tsx#L37)) | Enter key, arrow button | Calls `onSubmit()` and closes the dropdown. | Parent callback; `setIsFocused(false)`. |
| Input `onChange` ([L48](src/components/map/CinemaSearchField.tsx#L48)) | Keystroke | Reports the new text. | `onQueryChange`. |
| Input `onFocus` ([L55](src/components/map/CinemaSearchField.tsx#L55)) | Focus | Opens dropdown; notifies parent (mobile uses it to raise the sheet). | `setIsFocused(true)`, `onFocus?.()`. |
| Suggestion `onMouseDown` ([L81](src/components/map/CinemaSearchField.tsx#L81)) | Click on a suggestion | Uses **mousedown + preventDefault** so it fires before the input's blur closes the list. | `onSelectSuggestion(city)`, close dropdown. |

The input is `disabled` while geocoding, so it loses focus during a Nominatim lookup.

---

## 8. `FilterPillsRow` + `ExpandedFilterPanel`

[src/components/map/FilterPillsRow.tsx](src/components/map/FilterPillsRow.tsx) ·
[src/components/map/ExpandedFilterPanel.tsx](src/components/map/ExpandedFilterPanel.tsx)

| Name | Trigger | What it does | Side effects |
|---|---|---|---|
| `PillButton` ([L20](src/components/map/FilterPillsRow.tsx#L20)) | render | A `Badge` acting as a button (`role`, `tabIndex`). Enter/Space activates it. Variant depends on active/city/signature. | `onClick` → parent. |
| `isExpanded` state ([L66](src/components/map/FilterPillsRow.tsx#L66)) | "Alle Merkmale anzeigen" / "Weniger anzeigen" | Swaps the quick-pill row for `ExpandedFilterPanel` in place. | Local state. |
| "Alle Merkmale anzeigen" `onClick` ([L93](src/components/map/FilterPillsRow.tsx#L93)) | click | Expands and fires `onExpand` (mobile → sheet `"full"`). Collapse does **not** fire anything. | `setIsExpanded(true)`, `onExpand?.()`. |
| City pill `onClick` ([L112](src/components/map/FilterPillsRow.tsx#L112)) | click | → `onSelectCity(city)` (toggle logic lives in `MapExplorer`). | Parent callback. |
| `ALL_SIGNATURE_TAGS` ([ExpandedFilterPanel L15](src/components/map/ExpandedFilterPanel.tsx#L15)) | Module constant | All keys of `FEATURE_DESCRIPTIONS`. | — |
| Badge `onClick` / `onKeyDown` ([ExpandedFilterPanel L57](src/components/map/ExpandedFilterPanel.tsx#L57), [L86](src/components/map/ExpandedFilterPanel.tsx#L86)) | click / Enter / Space | Toggles a format tag or a practical key. | `onToggleSignatureTag` / `onTogglePracticalKey`. |

> The Enter/Space keyboard handler is repeated three times, once in `PillButton` and twice in `ExpandedFilterPanel`. `ExpandedFilterPanel` could reuse `PillButton`.

---

## 9. `CuratedCarousel` — [src/components/map/CuratedCarousel.tsx](src/components/map/CuratedCarousel.tsx)

"Besonders sehenswert" row with arrow-only pagination and a peeking next card.

| Name | Trigger | What it does | Side effects |
|---|---|---|---|
| `index` state ([L34](src/components/map/CuratedCarousel.tsx#L34)) | arrows | Leftmost visible card. It drives `translateX(calc(-index * (30% + gap)))`. | — |
| `goBack()` / `goForward()` ([L41](src/components/map/CuratedCarousel.tsx#L41)) | ‹ / › buttons | Step the index, clamped to `[0, length−1]`. | `setIndex`. |
| `canGoBack` / `canGoForward` | every render | Show/hide arrows. | — |
| Primary image pick ([L59](src/components/map/CuratedCarousel.tsx#L59)) | render per card | `is_primary` image, else the first, else `undefined` (card falls back). | — |

> ⚠️ `index` is not reset when `cinemas` changes, for example when the scope moves to another city. If the new list is shorter than the old `index`, the track is translated past its end and shows empty space. Only the back arrow is available until the user steps back.

`CinemaCarouselCard` ([file](src/components/map/CinemaCarouselCard.tsx)) is presentational. Its image falls back to `getFallbackImage` and its subtitle is the city plus the first signature tag. Click → `onSelect(id)`.

---

## 10. `CinemaList` + `PillScrollbar`

[src/components/map/CinemaList.tsx](src/components/map/CinemaList.tsx) ·
[src/components/map/PillScrollbar.tsx](src/components/map/PillScrollbar.tsx)

`CinemaList` virtualizes up to ~1,800 rows with `react-window` (fixed `ROW_HEIGHT = 88`).

| Name | Trigger | What it does | Side effects |
|---|---|---|---|
| `Row` ([L34](src/components/map/CinemaList.tsx#L34)) | react-window, per visible row | Renders `CinemaListItem` for `rows[index]` in the positioned `style`. | — |
| `listRef` callback ([L64](src/components/map/CinemaList.tsx#L64)) | List mount/unmount | Captures the scroll element for the Firefox scrollbar. | `setScroller(element)`. |

`PillScrollbar` is a custom pill-shaped scrollbar, visible only in Firefox. Chromium and WebKit style their native bar in `globals.css`.

| Name | Trigger | What it does | Side effects |
|---|---|---|---|
| `update()` ([L23](src/components/map/PillScrollbar.tsx#L23)) | scroll, resize, rAF after mount | Computes thumb size (≥ 32 px) and position from `scrollTop/scrollHeight/clientHeight`. Hides the thumb when the content fits. | `setThumb` (no-op if already hidden). |
| Subscribe effect ([L37](src/components/map/PillScrollbar.tsx#L37)) | `element`, `update`, `contentKey` (row count) | Adds a passive scroll listener, a ResizeObserver, and an initial rAF `update`. | Listener/observer/rAF; all removed on cleanup. |
| `onThumbPointerDown(e)` ([L50](src/components/map/PillScrollbar.tsx#L50)) | Pointer down on thumb | Starts a drag with pointer capture. Each `pointermove` maps Δy to `scrollTop`. Listeners are removed on up/cancel. | Pointer capture; writes `element.scrollTop`. |
| `onTrackPointerDown(e)` ([L78](src/components/map/PillScrollbar.tsx#L78)) | Pointer down on bare track | Pages up or down by one viewport height, depending on click side, with smooth scroll. | `element.scrollBy`. |

`CinemaListItem` ([file](src/components/map/CinemaListItem.tsx)) is presentational. It shows name, rating, city, the precomputed distance, and a fixed-height tag slot that keeps rows exactly 88 px. Click → `onSelect(id)`.

---

## 11. Custom hooks — [src/hooks/](src/hooks/)

| Hook | Trigger | What it does | Side effects |
|---|---|---|---|
| `useMediaQuery(query)` ([file](src/hooks/useMediaQuery.ts)) | `useSyncExternalStore` subscribe on mount; re-renders on `matchMedia` `change` | Returns `null` on the server and during hydration, then the real match. `MapExplorer` renders **no panel** while it is `null` instead of flashing the wrong layout. | `matchMedia` change listener (removed on unsubscribe). |
| `useElementHeight()` ([file](src/hooks/useElementHeight.ts)) | Ref callback when the node attaches; ResizeObserver callbacks | Returns `[ref, height]`. `height` is `0` until measured. Uses a React 19 ref-callback cleanup to disconnect. | ResizeObserver; `setHeight`. |
| `useReferencePoint()` ([file](src/hooks/useReferencePoint.ts)) | Mount effect | Runs `fetchIpLocation()` once, which gives `source: "ip"` and label = city or "Ungefährer Standort". The override is stored **separately**, so clearing it reverts to the IP point instead of losing it. Returns `override ?? ip`. | Network (IP geolocation). Sets `ipReferencePoint`, `isResolved`. |
| ↳ `setReferencePointOverride(p)` | `applyReferencePoint` in `MapExplorer` | Stores the override. | State write. |
| ↳ `clearReferencePointOverride()` | City-pill toggle-off | Clears only the override. | State write. |

`isResolved` and `isOverridden` are returned but not used by any consumer yet.

---

## 12. Small / presentational components (no logic)

| Component | Notes |
|---|---|
| [MobileDetailPanel](src/components/map/MobileDetailPanel.tsx) | Back button → `onBack`; renders `CinemaDetailContent` in a scroller. |
| [CinemaFeatures](src/components/map/CinemaFeatures.tsx) | `CinemaFeatureSections` calls `resolveCinemaFeatures` and renders groups. `PaymentRow` shows icon badges and `FeatureList` shows an icon list (text features get a two-line layout). Pure render. |
| [CinemaOpeningHours](src/components/map/CinemaOpeningHours.tsx) | `buildOpeningHoursWeek` + `getOpeningHoursNote`. `todayIndex = (getDay() + 6) % 7` converts JS's Sunday-first numbering to Monday-first. Pure render (reads the clock). |
| [SignatureFeatureTags](src/components/map/SignatureFeatureTags.tsx) | Shows up to `limit` tags from `getCinemaSignatureTags`. Pure. |
| [cinemaIcon.ts](src/components/map/cinemaIcon.ts) | `getCinemaIcon(isSelected)` returns a Leaflet `divIcon`. **Unused.** It is only referenced by the commented-out Leaflet code in `MapView`, and it still imports `leaflet`. |
| `blog/*`, `layout/*`, `legal/*` | Server-safe presentational components. `BlogPagination` has `pageHref(page)` (page 1 → `/blog`, else `?page=N`) and `PaginationLink`. `SocialIcons` defines four inline SVG icon components. `mdxComponents` maps MDX elements to styled components. None have effects or state. |
| `ui/*` | shadcn primitives (badge, button, card, input, scroll-area). Not mapped. |

---

## Observations surfaced while mapping

1. **Carousel index not reset** when its cinema list changes (§9). This is a likely visual bug after scope changes.
2. **Silent cooldown no-op** in `handleSearchSubmit`. A second submit within 1 s of a Nominatim call returns without feedback, which contradicts the "don't silently no-op" comment in step (c).
3. **Dead code:** module-level `FEATURE_FLAG_LABELS` in `CinemaDetailView`, the Leaflet block in `MapView`, and `cinemaIcon.ts` (plus its `leaflet` import).
4. **Redundant state:** `MapView` keeps both `mapLoaded` and `mapReady`, which are always set together in `handleMapLoad`.
5. **Duplicated key handler** for badge-buttons in `FilterPillsRow` / `ExpandedFilterPanel` (§8).

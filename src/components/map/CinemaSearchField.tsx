"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";

interface CinemaSearchFieldProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** The one search-resolution entry point; Enter and the button both call it. */
  onSubmit: () => void;
  suggestions: string[];
  onSelectSuggestion: (cityName: string) => void;
  isGeocoding: boolean;
  geocodeError: string | null;
  onFocus?: () => void;
}

/**
 * Search input + city autocomplete + explicit submit button, shared by the
 * desktop card and the mobile sheet. Both submit paths call `onSubmit`.
 */
export function CinemaSearchField({
  query,
  onQueryChange,
  onSubmit,
  suggestions,
  onSelectSuggestion,
  isGeocoding,
  geocodeError,
  onFocus,
}: CinemaSearchFieldProps) {
  // Only controls the autocomplete dropdown's visibility.
  const [isFocused, setIsFocused] = useState(false);
  const showSuggestions = isFocused && suggestions.length > 0;

  /**
   * Shared by Enter and the arrow button, so both paths behave the same:
   * resolve the query upstream, then close the suggestion dropdown so it
   * doesn't cover the results it just produced.
   *
   * Only `isFocused` is cleared. Real focus stays in the input, so the
   * dropdown re-opens on the next focus event, not on the next keystroke.
   * The arrow button is disabled for blank input; Enter is not, so it relies
   * on `onSubmit` ignoring blank queries.
   */
  const submit = () => {
    onSubmit();
    setIsFocused(false);
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <Input
          placeholder="Kino oder Stadt suchen…"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submit();
            }
          }}
          onFocus={() => {
            setIsFocused(true);
            onFocus?.();
          }}
          onBlur={() => setIsFocused(false)}
          disabled={isGeocoding}
          enterKeyHint="search"
          className="pr-10"
        />
        <button
          type="button"
          onClick={submit}
          disabled={isGeocoding || query.trim().length === 0}
          aria-label="Suchen"
          className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          <ArrowRight className="size-4" />
        </button>
        {showSuggestions && (
          <ul className="absolute top-full left-0 z-40 mt-1 w-full overflow-hidden rounded-md border border-white/10 bg-card shadow-lg">
            {suggestions.map((city) => (
              <li key={city}>
                <button
                  type="button"
                  // onMouseDown fires before the input's onBlur, so the
                  // dropdown doesn't close before the click registers.
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onSelectSuggestion(city);
                    setIsFocused(false);
                  }}
                  className="block w-full px-3 py-2 text-left text-sm text-foreground hover:bg-accent"
                >
                  {city}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {isGeocoding && (
        <p className="px-0.5 text-xs text-muted-foreground">Ort wird gesucht…</p>
      )}
      {!isGeocoding && geocodeError && (
        <p className="px-0.5 text-xs text-destructive">{geocodeError}</p>
      )}
    </div>
  );
}

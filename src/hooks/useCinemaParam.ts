"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { CINEMA_PARAM, withCinema } from "@/lib/cinemaLink";

/**
 * Set in `history.state` on the entry that opening a cinema added, so closing
 * it can step back over that entry instead of adding another one.
 */
const OWN_ENTRY = "kinoEntry";

function currentKey(): string | null {
  return new URLSearchParams(window.location.search).get(CINEMA_PARAM) || null;
}

function urlWith(key: string | null): string {
  const { pathname, search, hash } = window.location;
  return `${pathname}${withCinema(search, key)}${hash}`;
}

/**
 * The open cinema, kept in the address (`?kino=`), which is its only store:
 * reload, shared links and Back/Forward need no extra handling.
 *
 * Uses the native history API, which Next keeps `useSearchParams` in step with,
 * without a request to the server. Always pass a fresh state object: handing
 * back `window.history.state` makes Next skip that update.
 *
 * History: opening from the list adds one entry, switching to another cinema
 * replaces it, so Back leads to the list and not through every cinema seen.
 */
export function useCinemaParam() {
  const openKey = useSearchParams().get(CINEMA_PARAM) || null;

  // `history.back()` takes effect later; a second click until then must not
  // step back twice and leave the site.
  const isGoingBackRef = useRef(false);
  useEffect(() => {
    const handlePopState = () => {
      isGoingBackRef.current = false;
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openCinema = useCallback((key: string) => {
    const previous = currentKey();
    if (previous === key) return;
    if (previous === null) {
      window.history.pushState({ [OWN_ENTRY]: true }, "", urlWith(key));
    } else {
      const isOwn = window.history.state?.[OWN_ENTRY] === true;
      window.history.replaceState({ [OWN_ENTRY]: isOwn }, "", urlWith(key));
    }
  }, []);

  const closeCinema = useCallback(() => {
    if (currentKey() === null || isGoingBackRef.current) return;
    if (window.history.state?.[OWN_ENTRY] === true) {
      isGoingBackRef.current = true;
      window.history.back();
    } else {
      // Arrived by a link: there is no list entry to go back to.
      window.history.replaceState({}, "", urlWith(null));
    }
  }, []);

  return { openKey, openCinema, closeCinema };
}

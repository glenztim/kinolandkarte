"use client";

import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  buildOpeningHoursWeek,
  getOpeningHoursNote,
} from "@/lib/cinemaOpeningHours";
import type {
  CinemaOpeningHoursMeta,
  CinemaOpeningHoursRow,
} from "@/types/cinema";

interface CinemaOpeningHoursProps {
  rows: CinemaOpeningHoursRow[];
  meta: CinemaOpeningHoursMeta | null;
}

/**
 * Opening hours for a cinema. Shows the structured weekly grid when
 * `cinema_opening_hours` rows exist, and/or a free-text note from
 * `cinemas.opening_hours` (e.g. "öffnet 15 Minuten vor Beginn der ersten
 * Vorstellung") when that carries information the grid does not. Cinemas with
 * neither render nothing.
 */
export function CinemaOpeningHours({ rows, meta }: CinemaOpeningHoursProps) {
  const hasRows = rows.length > 0;
  const note = getOpeningHoursNote(meta, hasRows);

  if (!hasRows && !note) return null;

  const week = hasRows ? buildOpeningHoursWeek(rows) : [];
  // JS getDay(): 0 = Sunday. Our day_of_week: 0 = Monday.
  const todayIndex = (new Date().getDay() + 6) % 7;

  return (
    <section className="flex flex-col gap-2 p-4">
      <h3 className="text-sm font-semibold text-foreground">Öffnungszeiten</h3>

      {hasRows && (
        <dl className="flex flex-col gap-1 text-sm">
          {week.map((day) => {
            const isToday = day.dayOfWeek === todayIndex;
            return (
              <div
                key={day.dayOfWeek}
                className="flex items-center justify-between gap-4"
              >
                <dt
                  className={cn(
                    "text-muted-foreground",
                    isToday && "font-medium text-foreground",
                  )}
                >
                  {day.label}
                </dt>
                <dd
                  className={cn(
                    "tabular-nums",
                    day.hasData && !day.isClosed
                      ? "text-foreground"
                      : "text-muted-foreground",
                    isToday && "font-medium",
                  )}
                >
                  {day.summary}
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      {note && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Clock className="mt-0.5 size-4 shrink-0" />
          <span>{note}</span>
        </p>
      )}
    </section>
  );
}

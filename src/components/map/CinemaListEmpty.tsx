import { Button } from "@/components/ui/button";

interface CinemaListEmptyProps {
  /** Empty only because of the map restriction, not the search or filters. */
  isAreaEmpty: boolean;
  onShowAll: () => void;
}

export function CinemaListEmpty({ isAreaEmpty, onShowAll }: CinemaListEmptyProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-2 py-6 text-center text-sm text-muted-foreground">
      <p>{isAreaEmpty ? "Keine Kinos in diesem Kartenbereich." : "Keine Kinos gefunden."}</p>
      {isAreaEmpty && (
        <Button variant="outline" size="sm" onClick={onShowAll}>
          Alle Kinos anzeigen
        </Button>
      )}
    </div>
  );
}

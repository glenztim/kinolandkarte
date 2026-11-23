import type { Metadata } from "next";
import { LegalArticle } from "@/components/legal/LegalArticle";

export const metadata: Metadata = {
  title: "Über Kinokarte",
  description: "Was Kinokarte ist und woher die Daten kommen.",
};

export default function UeberPage() {
  return (
    <LegalArticle title="Über Kinokarte">
      <section>
        <h2>Was ist Kinokarte?</h2>
        <p>
          Kinokarte ist eine interaktive Karte aller Kinos in Deutschland
          — mit besonderem Fokus auf besondere Vorführformate: IMAX,
          70mm-Filmprojektion und Dolby Atmos. Statt Kino-Webseiten
          einzeln zu durchsuchen, siehst du auf einen Blick, welches Kino
          in deiner Nähe welches Format anbietet.
        </p>
      </section>

      <section>
        <h2>Woher kommen die Daten?</h2>
        <p>
          Die Grunddaten zu Kinos (Standort, Name, Sonderformate) stammen
          aus offenen Quellen wie OpenStreetMap und Wikidata und werden
          von uns geprüft, ergänzt und aktuell gehalten. Die Karte selbst
          wird mit der Open-Source-Bibliothek MapLibre GL und Kartenkacheln
          von OpenFreeMap dargestellt.
        </p>
      </section>

      <section>
        <h2>Ist dein Kino nicht dabei oder fehlerhaft?</h2>
        <p>
          Über die <a href="/kontakt">Kontaktseite</a> kannst du uns
          fehlende Kinos oder veraltete Angaben melden.
        </p>
      </section>
    </LegalArticle>
  );
}

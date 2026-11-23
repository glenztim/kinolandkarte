import type { Metadata } from "next";
import { LegalArticle } from "@/components/legal/LegalArticle";

export const metadata: Metadata = {
  title: "Kontakt – Kinokarte",
  description: "So erreichst du uns bei Fragen, Korrekturen oder Feedback zu Kinokarte.",
};

export default function KontaktPage() {
  return (
    <LegalArticle
      title="Kontakt"
      lead="Fragen, Korrekturen zu einem Kino oder Feedback zur Karte? Schreib uns."
    >
      <section>
        <h2>E-Mail</h2>
        <p>
          <a href="mailto:glenztim@gmail.com">glenztim@gmail.com</a>
        </p>
      </section>

      <section>
        <h2>Fehler in den Kinodaten melden</h2>
        <p>
          Stimmen die Formate, Öffnungszeiten oder Ausstattungsmerkmale
          eines Kinos nicht mehr? Schreib uns kurz, um welches Kino es
          geht und was sich geändert hat — wir prüfen und aktualisieren
          den Eintrag.
        </p>
      </section>
    </LegalArticle>
  );
}

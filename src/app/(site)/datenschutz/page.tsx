import type { Metadata } from "next";
import { LegalArticle } from "@/components/legal/LegalArticle";

export const metadata: Metadata = {
  title: "Datenschutzerklärung – Kinokarte",
  description: "Informationen zur Verarbeitung personenbezogener Daten auf Kinokarte.",
};

export default function DatenschutzPage() {
  return (
    <LegalArticle
      title="Datenschutzerklärung"
      lead="Stand: September 2026"
    >
      <section>
        <h2>1. Verantwortlicher</h2>
        <p>
          Verantwortlich für die Datenverarbeitung auf dieser Website im
          Sinne der Datenschutz-Grundverordnung (DSGVO) ist:
        </p>
        {/* TODO: identisch zum Impressum halten, sobald dort ausgefüllt. */}
        <p>
          Tim Glenz
          <br />
          Scharnhorststraße 2
          <br />
          97082 Würzburg
          <br />
          Deutschland
          <br />
          E-Mail: <a href="mailto:glenztim@gmail.com">glenztim@gmail.com</a>
        </p>
      </section>

      <section>
        <h2>2. Auf einen Blick: keine Cookies, kein Tracking</h2>
        <p>
          Kinokarte setzt keine Cookies, kein Local Storage, keine
          Web-Analyse-Tools (z. B. Google Analytics) und keine
          Werbe-/Tracking-Dienste Dritter ein. Es werden keine Nutzerprofile
          gebildet. Die einzigen personenbezogenen Daten, die im Rahmen der
          Nutzung verarbeitet werden, sind die im Folgenden beschriebenen
          IP-Adressen und Standortdaten sowie technische Server-Logdaten.
        </p>
      </section>

      <section>
        <h2>3. Hosting und Server-Logfiles</h2>
        <p>
          Beim Aufruf dieser Website verarbeitet unser Hosting-Anbieter
          {/* TODO: Hosting-Anbieter benennen (z. B. Vercel, Netlify, eigener Server). */}{" "}
          [Name des Hosting-Anbieters] automatisch technische
          Zugriffsdaten, die dein Browser übermittelt, u. a.
          IP-Adresse, Datum und Uhrzeit der Anfrage, aufgerufene Seite,
          übertragene Datenmenge, Browsertyp und -version sowie
          Referrer-URL. Diese Server-Logfiles dienen der Auslieferung der
          Website, der Erkennung von Störungen und der Abwehr von
          Missbrauch und werden nach kurzer Zeit automatisch gelöscht.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes
          Interesse an einem sicheren und funktionsfähigen Betrieb der
          Website).
        </p>
      </section>

      <section>
        <h2>4. Kartendarstellung (OpenFreeMap / MapLibre GL)</h2>
        <p>
          Die interaktive Karte wird mit der Open-Source-Bibliothek
          MapLibre GL dargestellt. Die dafür benötigten Kartenkacheln
          werden von OpenFreeMap geladen (tiles.openfreemap.org). Dabei
          wird technisch bedingt deine IP-Adresse an die Server von
          OpenFreeMap übertragen, ohne die eine Auslieferung der
          Kartendaten an deinen Browser nicht möglich wäre.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes
          Interesse an der Darstellung der Karte). Kartendaten:{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
          >
            © OpenStreetMap-Mitwirkende
          </a>
          .
        </p>
      </section>

      <section>
        <h2>5. Ungefährer Standort per IP-Adresse</h2>
        <p>
          Damit dir beim Öffnen der Karte direkt Kinos in deiner Nähe
          angezeigt werden können, ruft dein Browser beim Laden der
          Startseite automatisch den Dienst{" "}
          <a
            href="https://ipapi.co/"
            target="_blank"
            rel="noopener noreferrer"
          >
            ipapi.co
          </a>{" "}
          auf, um aus deiner IP-Adresse eine ungefähre, stadtgenaue
          Position zu ermitteln. Diese Anfrage geht direkt von deinem
          Browser an ipapi.co — unsere eigenen Server sind daran nicht
          beteiligt und erhalten diese Daten nicht. Informationen zur
          Verarbeitung durch diesen Anbieter findest du in der{" "}
          <a
            href="https://ipapi.co/privacy/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Datenschutzerklärung von ipapi.co
          </a>
          . Da der Anbieter seinen Sitz außerhalb der EU haben kann, ist
          dabei eine Datenübermittlung in ein Drittland nicht
          auszuschließen.
        </p>
        <p>
          Das auf diesem Weg ermittelte Ergebnis (Koordinaten und ggf. ein
          Stadtname) wird ausschließlich im Arbeitsspeicher deines
          Browsers gehalten, um die Kinoliste und den Kartenausschnitt
          für die Dauer deines Besuchs zu sortieren. Es wird nicht in
          einer Datenbank, einem Cookie oder Local Storage gespeichert
          und ist nach dem Schließen oder Neuladen der Seite wieder
          verloren. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO
          (berechtigtes Interesse an einer ortsbezogenen
          Grundfunktion der Karte ohne Registrierung). Du kannst diese
          ungefähre Position jederzeit überschreiben, indem du eine
          Stadt auswählst, suchst oder deinen genauen Standort freigibst
          (siehe Abschnitt 6).
        </p>
      </section>

      <section>
        <h2>6. Genauer Standort (Geräte-Standort)</h2>
        <p>
          Wenn du aktiv auf „Genauen Standort verwenden“
          klickst, fragt dein Browser die Freigabe deines genauen
          Geräte-Standorts über die Geolocation-Schnittstelle des
          Browsers ab. Ohne deine ausdrückliche Freigabe im
          Berechtigungsdialog findet keine Ermittlung statt. Die
          Koordinaten werden ausschließlich lokal in deinem Browser
          verarbeitet, um die Kinoliste zu sortieren und einen Punkt auf
          der Karte zu setzen — sie werden zu keinem Zeitpunkt an unsere
          Server oder an Dritte übertragen und nicht gespeichert.
          Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a
          DSGVO), die du jederzeit über die Standort-Einstellungen
          deines Browsers oder Betriebssystems widerrufen kannst.
        </p>
      </section>

      <section>
        <h2>7. Ortssuche</h2>
        <p>
          Wenn du im Suchfeld einen Ort eingibst, wird zunächst geprüft,
          ob dieser Ort bereits in unserem eigenen, lokal geladenen
          Kino-Datensatz vorkommt — in diesem Fall verlässt deine
          Eingabe den Browser nicht. Findet sich kein Treffer, wird dein
          Suchtext an unseren eigenen Server übermittelt, der ihn
          serverseitig an den Geokodierungsdienst Nominatim von
          OpenStreetMap weiterleitet, um Koordinaten zu ermitteln. Dabei
          erhält Nominatim nur den Suchtext und die IP-Adresse unseres
          Servers, nicht deine eigene IP-Adresse. Erfolgreiche Ergebnisse
          werden kurzzeitig auf unserem Server zwischengespeichert, um
          wiederholte Anfragen für denselben Ort zu vermeiden.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes
          Interesse an einer funktionierenden Ortssuche). Weitere Hinweise:{" "}
          <a
            href="https://osmfoundation.org/wiki/Privacy_Policy"
            target="_blank"
            rel="noopener noreferrer"
          >
            Datenschutzerklärung der OpenStreetMap Foundation
          </a>
          .
        </p>
      </section>

      <section>
        <h2>8. Kino- und Bilddaten</h2>
        <p>
          Die auf der Karte angezeigten Kinodaten und Bilder stammen aus
          einer eigenen Datenbank (Supabase) sowie aus öffentlichen
          Quellen wie OpenStreetMap und Wikidata. Diese Inhalte betreffen
          Kinos als Einrichtungen, nicht dich als Besucher:in, und
          werden unabhängig von deinem Besuch bereitgestellt.
        </p>
      </section>

      <section>
        <h2>9. Deine Rechte</h2>
        <p>Dir stehen als betroffener Person folgende Rechte zu:</p>
        <ul>
          <li>Auskunft über die zu dir gespeicherten Daten (Art. 15 DSGVO)</li>
          <li>Berichtigung unrichtiger Daten (Art. 16 DSGVO)</li>
          <li>Löschung deiner Daten (Art. 17 DSGVO)</li>
          <li>Einschränkung der Verarbeitung (Art. 18 DSGVO)</li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO)</li>
          <li>Widerspruch gegen die Verarbeitung (Art. 21 DSGVO)</li>
        </ul>
        <p>
          Wende dich dazu gerne über die auf der{" "}
          <a href="/kontakt">Kontaktseite</a> genannte E-Mail-Adresse an
          uns. Außerdem hast du das Recht, dich bei einer
          Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO), z. B.
          bei der für deinen Wohnort zuständigen Landesdatenschutzbehörde.
        </p>
      </section>

      <section>
        <h2>10. Änderungen dieser Erklärung</h2>
        <p>
          Wir passen diese Datenschutzerklärung an, sobald sich die
          eingesetzten Dienste oder die Rechtslage ändern. Es gilt die
          jeweils aktuelle, auf dieser Seite veröffentlichte Fassung.
        </p>
      </section>
    </LegalArticle>
  );
}

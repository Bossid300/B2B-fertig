# React + Vite

## Location-Quick-Check

Der Button „Location jetzt anbieten“ öffnet ein Formular ohne Registrierung.
`api/locationInterest.php` muss zusammen mit dem Frontend bereitgestellt werden;
der PHP-Mailversand muss eingerichtet sein. Anfragen werden an
`support@gigsda.com` gesendet. Eine Erfolgsmeldung erscheint nur, wenn PHP die
Nachricht an den Mailversand übergeben konnte; dies garantiert keine Zustellung.

## Event-Reservierungen

Vor der Bereitstellung `api/migrations/007_create_event_reservations.sql` und
anschließend `api/migrations/008_extend_event_reservation_status.sql` auf MariaDB
anwenden. Letztere Migration erweitert nur die Statuswerte der vorhandenen Tabelle;
bei bereits bestehender Tabelle ist sie ebenfalls erforderlich.
`api/createEventReservation.php`, `api/getEventReservations.php`,
`api/updateEventReservationStatus.php`, `api/getEventAvailability.php`,
`api/reservationAvailability.php`, `api/getEvents.php` und `api/saveEvent.php`
zusammen mit dem Frontend bereitstellen. Für das Kontingent ist keine weitere
Tabelle erforderlich.

Öffentlich sichtbare reguläre Live-Events können ohne Anmeldung reserviert werden,
wenn unter „Tickets & Eventstatus“ ein positives ganzzahliges Kontingent hinterlegt
ist. Dies gilt auch bei freiem Eintritt; Demo-Events und Votings sind ausgenommen.
Ohne Kontingent sind Reservierungen und der Reservierungstab nicht freigeschaltet.
Es erfolgt weder eine Zahlung noch eine automatische Bestätigungs-E-Mail.

Die Summe von `quantity` für `RESERVED`, `PAID`, `CHECKED_IN` und
`CHECKED_OUT` belegt das Kontingent; `CANCELLED` wird nicht
mitgezählt. Ab 80 % Belegung lautet der berechnete Status
„Fast ausverkauft“, bei voller Belegung „Ausverkauft“. Anfragen über die Restmenge
und Kontingentänderungen unter die bereits belegte Menge werden serverseitig
abgelehnt.

Nur das angemeldete Eigentümerprofil kann im Arbeitsplatz im Tab „Reservierungen“
die Einträge einsehen. Links stehen Suche und Statusfilter, in der Mitte die Liste
und rechts die Details der ausgewählten Reservierung. Dort kann der Eigentümer
`RESERVED` als `PAID` markieren, `PAID` und `CHECKED_IN` vor- und zurücksetzen
und zwischen `CHECKED_IN` und `CHECKED_OUT` wechseln. Auch `PAID` kann zur
Korrektur auf `RESERVED` zurückgesetzt werden. `CHECKED_OUT` bedeutet, dass
bezahlte Gäste das Event vorübergehend verlassen haben; die Plätze bleiben belegt.
Statusänderungen prüfen den erwarteten Ausgangsstatus und werden bei Konflikten
abgelehnt. API und Frontend müssen zusammen aktualisiert werden.
Die KPI „Reserviert“ zählt alle Einträge; „Bezahlt“ zählt die Reservierungen
mit `PAID`, `CHECKED_IN` oder `CHECKED_OUT`. „Tickets“ summiert die belegenden
Mengen, „Frei“ zeigt Kontingent minus belegte Tickets. Die Statusmarkierung
wickelt keine Zahlung ab.

## Tagesablauf im Arbeitsplatz

Der Arbeitsplatz liest und speichert Programmpunkte über das bestehende
`event.timeline`-Feld, das auch der Event-Planer verwendet. Es gibt keine zweite
Datenquelle und keine zusätzliche Migration. Programmpunkte werden nach Uhrzeit
sortiert; Veranstalter können Titel, Uhrzeit und die vorhandene Notiz bearbeiten,
hinzufügen oder löschen. Die Event-Übersicht zeigt die Anzahl der gespeicherten
Programmpunkte.

## Persönliche Event-Aufgaben

Veranstalter können im Dashboard einfache persönliche Aufgaben zum Event
hinzufügen, abhaken und löschen. Die Aufgaben werden im bestehenden Event-Datensatz
gespeichert und in der Eventliste nur dem Eigentümerprofil zurückgegeben; dafür
ist keine zusätzliche Migration erforderlich.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Landingpage-Videoplaylist

Die Playlist wird in `src/components/LandingVideoPanel.jsx` gepflegt. Weitere
Videos können dort als Einträge mit `type: 'video'`, `title` und `src` ergänzt
werden; die Dateien müssen unter `public` für die Bereitstellung verfügbar sein.
Nach dem letzten Video beginnt die Playlist erneut. Autoplay startet stumm;
der gewählte Tonzustand bleibt beim Videowechsel erhalten. Livestream- und
Promo-Inhalte sind noch nicht implementiert.

## Verleiher: eigene Techniker

Im Verleiher-Profil unter „Verleiher-Business“ wird „Eigene Techniker vorhanden“
als Boolean `has_own_technicians` im bestehenden `profile_json` gespeichert.
Ohne Angabe gilt Nein; ältere Angaben in `own_technicians` werden übernommen,
solange das neue Feld fehlt. Eine Datenbankmigration ist nicht erforderlich.

## Media Library Phase 1

Before deploying the media library, apply `api/migrations/001_create_media_library.sql`
to the MariaDB database. This migration is intentionally not run by the application.

Set `GIGSDA_MEDIA_STORAGE_PATH` in the PHP runtime to a writable directory outside
the public web root. If unset, the API uses a `gigsda-media-storage` directory
beside the repository and rejects it if it resolves inside the configured document
root. The PHP runtime also needs the Fileinfo extension and upload limits large
enough for the supported media limits (25 MB images, 50 MB documents, 100 MB audio,
250 MB video).

The authenticated `api/media.php` endpoint lists the current user's uploaded media,
accepts new uploads, and streams authorized downloads. Phase 1 does not migrate or
modify profile and event media fields.

## Privater Kalender

Vor der Bereitstellung `api/migrations/002_create_private_calendar_entries.sql`
auf die MariaDB-Datenbank anwenden. Der Filter „Privat“ benötigt eine gültige
Anmeldung und verwaltet einen manuellen Eintrag pro Tag, Konto und Profil. Die API
ermittelt Konto und Profil aus der Sitzung; private Einträge erscheinen nicht in den
anderen Kalenderfiltern. Das Feld `source` hält manuelle Einträge von späteren
automatisch erzeugten Einträgen getrennt; eine automatische Erzeugung ist noch
nicht implementiert.

Der Privat-Filter zeigt zusätzlich eigene Events und aktive Free Spots, unabhängig
vom Standortfilter. Diese werden serverseitig anhand des Sitzungsprofils geladen;
stornierte Free Spots werden nicht als Belegung angezeigt. Für diese Erweiterung
ist keine neue Tabelle erforderlich; `api/privateCalendar.php` muss zusammen mit
dem Frontend bereitgestellt werden.

## Free-Spot-Buchungsdetails

Vor der Bereitstellung `api/migrations/003_extend_free_spots.sql` auf die bestehende
MariaDB-Datenbank anwenden und die Free-Spot-API einschließlich `freeSpotFields.php`
aktualisieren. Die neuen Felder sind optional; ältere Einträge behalten leere Angaben.
Festbeträge stehen in `budget_min`, Budgetspannen in `budget_min` und `budget_max`
(EUR). `booking_contact_user_id` wird für eine spätere Anfrageerweiterung mitgeführt;
die bestehende Anfrage geht weiterhin an das Eigentümerprofil.

Für die bearbeitbare Free-Spot-Adresse zusätzlich
`api/migrations/004_extend_free_spot_address.sql` anwenden. Straße und Hausnummer,
PLZ und Ort werden bei Änderungen gemeinsam über die bestehende Google-Geocodierung
aufgelöst; die neuen Koordinaten werden gespeichert. Alte Ortsangaben bleiben erhalten.

## Geocoding-Limits

Der Backend-Schlüssel steht als `geocoding_api_key` im bestehenden PHP-Array
`api/meta-config.php`. Der vorhandene Eintrag `api_key` für die Bannerfunktion
bleibt unverändert. Die Konfigurationsdatei ist von Git ausgeschlossen; ihr
Webzugriff wird durch `api/.htaccess` gesperrt. Vor der Bereitstellung des
Endpunkts den Geocoding-Schlüssel in der bestehenden Serverdatei eintragen,
ohne deren übrige Werte zu überschreiben. Fehlt der Schlüssel, liefert der
Endpunkt HTTP 503 und sendet keine Google-Anfrage.

`api/geocode.php` und `api/geocodeRateLimit.php` gemeinsam bereitstellen. PHP muss
das Verzeichnis `/home/.sites/47/site8678591/tmp/gigsda-geocode/` dauerhaft
beschreiben können. Der Unterordner wird bei Bedarf erstellt und darf nicht für
Gruppe oder andere Benutzer beschreibbar sein. Die Zählerdatei
`gigsda-geocode-rate-limit.json` wird beim ersten gültigen Aufruf automatisch
erstellt und muss für alle PHP-Prozesse derselbe dauerhaft gespeicherte
Dateiinhalt sein; sie darf nicht während des Betriebs gelöscht werden.
Prozessübergreifende `flock`-Sperren und gemeinsamer Speicher müssen auf dem
Hosting bestätigt werden. Die Datei enthält Zeitpunkte und pseudonymisierte
Client-IP-Werte, aber keine Adressen.

Der Endpunkt erlaubt je Client-IP höchstens zehn Anfragen in beliebigen
60 Sekunden und insgesamt höchstens 100 in beliebigen 24 Stunden. Er verwendet
`REMOTE_ADDR`, nicht vom Client gesetzte Proxy-Header. Erreichte Limits liefern
HTTP 429 mit `Retry-After`; nicht verfügbarer oder beschädigter Zählerspeicher
liefert HTTP 503. Beide Fälle verhindern den Google-Aufruf. Die Begrenzung gilt
nur für diesen PHP-Endpunkt, nicht für andere Nutzungen desselben API-Schlüssels.

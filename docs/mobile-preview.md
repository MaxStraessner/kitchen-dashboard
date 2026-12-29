# Kitchen Dashboard lokal ausprobieren

Die Vorschau verwendet das Compose-Projekt `kitchen-dashboard-preview` mit eigenen Datenbank- und Medienvolumes. Sie lädt keine produktive `.env`. Der Kalender zeigt Beispieldaten, die Kamera hat keine Quelle und Bring ist deaktiviert. Die Wetterabfrage läuft regulär. Die Anzeige des Gast-WLANs verwendet die bereits im Projekt enthaltene Bilddatei hinter der Anmeldung.

## Bedienung

1. Am PC [das Dashboard](http://localhost:8081/dashboard) öffnen und anmelden. Bei einer frischen Installation zuerst einen separaten Testhaushalt einrichten.
2. Auf dem Handy die private IPv4-Adresse dieses PCs mit Port 8081 im selben Heimnetz öffnen. Alternativ am PC [die Steuerung](http://localhost:8081/control) in einem zweiten Fenster öffnen. Das kleine Startmenü erscheint bei schmalen Bildschirmen nach der Anmeldung automatisch.
3. Im Familienkalender zu Tag, Woche, Monat oder Agenda wechseln. Die Tagesansicht enthält einen Ausblick auf sechs weitere Tage. In der Monatsansicht öffnet ein Datum den Tag. Am Handy steht in der Woche zusätzlich zum Stundenraster eine Liste bereit.
4. **Auf Küchendisplay zeigen** überträgt Ansicht und Datum. Sichtbare Displays prüfen alle vier Sekunden auf Änderungen. Bedienelemente direkt auf dem Dashboard gelten sofort für den Haushalt. Nach Mitternacht in Berlin folgt das Datum wieder dem aktuellen Tag. Die Ansichtsart bleibt erhalten.
5. Über die Steuerung lassen sich auch Essensplan, Aufgaben, Einkaufsliste, Fotos und Kamera öffnen. In der Vorschau nur Testinhalte und eigene Testpasswörter verwenden. Die Verbindung im Heimnetz läuft über HTTP. Keine Portweiterleitung ins Internet einrichten.

## Todoist pro Person

Unter **Einstellungen → Benutzerverwaltung** legt die Administration bei Bedarf ein eigenes Dashboard-Konto für jedes Familienmitglied an. Die Person meldet sich mit diesem Dashboard-Konto am PC über [localhost](http://localhost:8081/) an. In **Aufgaben → Mit Todoist anmelden** autorisiert sie ihr eigenes Konto und wählt ein Projekt. Erst **Offene Aufgaben freigeben** macht die Titel und den Anzeigenamen im Haushalt sichtbar. Für den Test empfiehlt sich ein eigenes Testprojekt.

Das Dashboard fordert Lese- und Schreibzugriff an. Bei einer Freigabe mit reinem Lesezugriff können Aufgaben in der Todoist-App eingetragen werden. Die Auswahl des freigegebenen Projekts beschränkt die Dashboard-Funktionen. Die OAuth-Berechtigung selbst gilt kontoweit. Nur die Person, die das Projekt freigegeben hat, kann aus dem Dashboard neue Aufgaben darin anlegen oder sie abschließen. Diese Aktionen wirken direkt in Todoist, auch in der lokalen Vorschau. Die lokale Haushaltsliste bleibt separat.

**Freigabe beenden** blendet das Projekt im Haushalt aus. **Konto trennen** löscht die lokale Verbindung. Für einen vollständigen Widerruf auch die Autorisierung bei Todoist entfernen. Ein administrativer Passwort-Reset trennt das persönliche Konto ebenfalls. Das Display fragt alle 15 Sekunden ab. Der Server puffert offene Aufgaben pro Verbindung bis zu 30 Sekunden.

Die Integration verwendet die [Todoist API v1 und OAuth](https://developer.todoist.com/api/v1/) mit dynamischer Clientregistrierung, PKCE und sitzungsgebundenem State. Die Anmeldung setzt HTTPS oder im Entwicklungsmodus den Hostnamen `localhost` voraus. Vor einem späteren produktiven Einsatz HTTPS mit sicheren Cookies, einen explizit erlaubten Ursprung und einen eigenen dauerhaft gesicherten `TODOIST_ENCRYPTION_KEY` einrichten. Den Vorschau-Schlüssel niemals übernehmen. Ohne Schlüssel ist die Einrichtung deaktiviert.

## Docker

Nur bei einer **neuen** Vorschau eine eigene, von Git ignorierte `.env.preview` anlegen. Die folgenden PowerShell-Befehle verwenden die installierte Python-Umgebung aus dem Projekt.

```powershell
if (!(Test-Path -LiteralPath .env.preview)) {
  backend\.venv\Scripts\python.exe -c "import secrets; from cryptography.fernet import Fernet; print('PREVIEW_DB_PASSWORD='+secrets.token_hex(24)); print('PREVIEW_TODOIST_KEY='+Fernet.generate_key().decode())" | Set-Content -Encoding ascii .env.preview
}
docker compose --env-file .env.preview -f deploy/compose.preview.yaml up -d --build --wait
```

Zuerst lokal einrichten. Für den Handytest `PREVIEW_LAN_IP` in `.env.preview` auf die aktuelle private IPv4-Adresse des PCs setzen. Die zusätzliche Compose-Datei bindet nur diese Adresse und den lokalen Port. Bei einem Wechsel des Netzwerks die Adresse kontrollieren.

```powershell
docker compose --env-file .env.preview -f deploy/compose.preview.yaml -f deploy/compose.preview.lan.yaml up -d --build --wait
```

So lässt sich ausschließlich die Vorschau stoppen. Daten und Medien bleiben erhalten.

```powershell
docker compose --env-file .env.preview -f deploy/compose.preview.yaml stop
```

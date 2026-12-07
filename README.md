# Partner Track

Mobile Trainings-App (PWA) als Spiel für das Online-Assessment im Bain-Bewerbungsprozess (TestGorilla-Format):
2–5-Minuten-Runden, XP, Combos, Level & Titel, Streak mit Freeze, Skill-Map mit Boss-Runden, Tages-Challenge,
Fehler-Rache, Vollsimulation Version A/B, Spickzettel und Statistik. Fragen auf Englisch, Erklärungen auf Deutsch.
Läuft komplett offline, Fortschritt bleibt lokal im Browser (kein Login, kein Backend).

## Auf dem iPhone installieren

Seite in Safari öffnen → Teilen-Symbol → „Zum Home-Bildschirm“.

## Entwicklung

```bash
npm install
npm run dev      # Dev-Server
npm test         # Unit-Tests (Generatoren, Fragenbanken, Spiellogik)
npm run build    # Typecheck + Production-Build (dist/)
```

Für GitHub Pages wird mit `BASE_PATH=/partner-track/ npm run build` gebaut und `dist/` in den Branch `gh-pages` gelegt.

## Inhalte

- **Generatoren** (`src/questions/generators`): Kopfrechnen, Numerical Reasoning, Working with Data, Problem Solving –
  unendlich viele Aufgaben mit Distraktoren aus typischen Fehlern. Die Tests rechnen jede Aufgabe unabhängig nach.
- **Kuratierte Banken** (`src/questions/banks`): Critical Thinking, Working with Data, Business Judgment,
  Leadership & People (Hersey-Blanchard), Problem Solving – je mindestens 25 Fragen mit Erklärung und „Falle“.

Inoffizielles Übungstool – keine Verbindung zu Bain & Company oder TestGorilla.

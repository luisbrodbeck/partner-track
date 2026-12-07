/** Spickzettel: compact, swipeable reference cards (German explanations, English-test conventions). */

export type CheatBlock =
  | { t: 'text'; v: string }
  | { t: 'formula'; v: string }
  | { t: 'example'; v: string }
  | { t: 'trap'; v: string }
  | { t: 'list'; v: string[] }
  | { t: 'table'; head: string[]; rows: string[][] };

export interface CheatCard {
  id: string;
  title: string;
  emoji: string;
  color: string;
  blocks: CheatBlock[];
}

export const CHEATS: CheatCard[] = [
  {
    id: 'growth',
    title: 'Prozent & Wachstum',
    emoji: '📈',
    color: '#38bdf8',
    blocks: [
      { t: 'formula', v: 'Wachstum = (Neu − Alt) / Alt' },
      { t: 'formula', v: 'Neu = Alt × (1 + g)' },
      { t: 'text', v: 'Mehrere Perioden: Faktoren multiplizieren, nicht Raten addieren.' },
      { t: 'example', v: '+10 % und dann +20 % → 1.1 × 1.2 = 1.32 → +32 % (nicht +30 %).' },
      { t: 'example', v: '−20 % und dann +20 % → 0.8 × 1.2 = 0.96 → insgesamt −4 %.' },
      { t: 'example', v: 'Rückwärts: Nach +25 % sind es 500 → vorher 500 / 1.25 = 400.' },
      { t: 'list', v: ['15 % = 10 % + 5 %', '12.5 % = 1/8 · 37.5 % = 3/8 · 16.7 % ≈ 1/6', 'Regel 72: Verdopplung nach ≈ 72 / Wachstumsrate Jahren (8 % → 9 Jahre)'] },
      { t: 'trap', v: 'Immer durch den ALTEN Wert teilen. Nach −50 % braucht es +100 %, um zurückzukommen.' },
    ],
  },
  {
    id: 'pp',
    title: 'Prozent vs. Prozentpunkte',
    emoji: '📐',
    color: '#a78bfa',
    blocks: [
      { t: 'text', v: 'Prozentpunkte (pp) = Differenz zweier Prozentwerte. Prozent (%) = relative Veränderung.' },
      { t: 'example', v: 'Marktanteil 20 % → 25 %: +5 pp, aber +25 % (5 / 20).' },
      { t: 'example', v: 'Zinssatz 2 % → 3 %: +1 pp = +50 %.' },
      { t: 'text', v: 'Absolute Werte: Anteil × Gesamtmarkt. 25 % von €2.4bn = €600m. Wächst der Markt mit, kann der Umsatz steigen, obwohl der Anteil sinkt.' },
      { t: 'trap', v: 'Meist stehen beide Varianten in den Optionen (z. B. „+5 pp“ und „+25 %“). Genau lesen, was gefragt ist: „percentage points“ oder „percent“.' },
    ],
  },
  {
    id: 'margin',
    title: 'Marge & Aufschlag',
    emoji: '💶',
    color: '#34d399',
    blocks: [
      { t: 'formula', v: 'Bruttomarge = (Umsatz − COGS) / Umsatz' },
      { t: 'formula', v: 'Operative Marge = (Bruttogewinn − operative Kosten) / Umsatz' },
      { t: 'formula', v: 'Aufschlag (Markup) = Gewinn / Kosten' },
      { t: 'example', v: 'Kosten 80, Preis 100 → Marge 20 % (20/100), Aufschlag 25 % (20/80).' },
      { t: 'trap', v: 'Marge bezieht sich auf den Umsatz, Aufschlag auf die Kosten. Bei der operativen Marge keine Kostenzeile vergessen.' },
    ],
  },
  {
    id: 'breakeven',
    title: 'Break-even',
    emoji: '⚖️',
    color: '#fb923c',
    blocks: [
      { t: 'formula', v: 'Deckungsbeitrag (DB) = Preis − variable Kosten pro Stück' },
      { t: 'formula', v: 'Break-even-Menge = Fixkosten / DB' },
      { t: 'formula', v: 'Mit Zielgewinn: (Fixkosten + Zielgewinn) / DB' },
      { t: 'example', v: 'Fix €30,000 · Preis €50 · variabel €35 → DB €15 → 2,000 Stück.' },
      { t: 'text', v: '„Mindestens wie viele Einheiten?“ → immer AUFrunden (1,333.3 → 1,334).' },
      { t: 'trap', v: 'Fixkosten / Preis ignoriert die variablen Kosten – diese Zahl steht oft als Falle in den Optionen.' },
    ],
  },
  {
    id: 'weighted',
    title: 'Gewichteter Durchschnitt',
    emoji: '🧮',
    color: '#fbbf24',
    blocks: [
      { t: 'formula', v: 'Ø = Σ (Wert × Gewicht) / Σ Gewichte' },
      { t: 'example', v: 'A: 2,000 Bons à €20 · B: 1,000 Bons à €50 → (40,000 + 50,000) / 3,000 = €30 (nicht €35).' },
      { t: 'text', v: 'Der Schnitt liegt immer näher an der Gruppe mit dem größeren Gewicht.' },
      { t: 'text', v: 'Zielwert rückwärts: nötige Summe = Ziel-Ø × Gesamtmenge − bisherige Summe.' },
      { t: 'trap', v: 'Der einfache Durchschnitt der Durchschnitte ist falsch, sobald die Gruppen unterschiedlich groß sind.' },
    ],
  },
  {
    id: 'median',
    title: 'Median vs. Mittelwert',
    emoji: '📊',
    color: '#2dd4bf',
    blocks: [
      { t: 'text', v: 'Median = mittlerer Wert der SORTIERTEN Liste; bei gerader Anzahl das Mittel der beiden mittleren Werte.' },
      { t: 'text', v: 'Mittelwert = Summe / Anzahl – wird von Ausreißern stark verzerrt.' },
      { t: 'example', v: '3, 4, 5, 6, 52 → Median 5, Mittelwert 14.' },
      { t: 'text', v: 'Schiefe Daten (Gehälter, Immobilienpreise, Lieferzeiten): Der Median beschreibt den „typischen“ Fall besser.' },
      { t: 'trap', v: 'Unsortiert abgelesen ist der häufigste Median-Fehler. Ausreißer entfernen ändert den Median kaum, den Mittelwert stark.' },
    ],
  },
  {
    id: 'data-traps',
    title: 'Daten-Fallen',
    emoji: '🔬',
    color: '#22d3ee',
    blocks: [
      {
        t: 'list',
        v: [
          'Korrelation ≠ Kausalität: Drittvariable? Umgekehrte Richtung? Zufall?',
          'Verzerrte Stichprobe: nur Freiwillige, nur Überlebende, nur App-Nutzer',
          'Basiseffekt: +100 % von einer winzigen Basis sagt wenig',
          'Abgeschnittene y-Achse lässt kleine Unterschiede riesig wirken',
          'Simpson-Paradox: Der Gesamttrend kann sich in den Untergruppen umkehren',
          'Vorher/Nachher ohne Kontrollgruppe beweist keinen Effekt',
        ],
      },
      { t: 'text', v: 'Leitfrage: Beantwortet genau diese Kennzahl die Business-Frage? (z. B. Umsatz pro Kunde vs. Gesamtumsatz, Rate vs. absolute Zahl)' },
      { t: 'trap', v: '„Select all that apply“: Nur ankreuzen, was die Daten eindeutig belegen – „mehr als doppelt“ heißt > 2×, „jeden Monat“ duldet keine Ausnahme.' },
    ],
  },
  {
    id: 'syllogism',
    title: 'Syllogismus-Regeln',
    emoji: '🧠',
    color: '#c084fc',
    blocks: [
      {
        t: 'list',
        v: [
          '✓ Alle A sind B + Alle B sind C → Alle A sind C',
          '✓ Alle A sind B + Einige C sind A → Einige C sind B',
          '✓ Kein A ist B + Alle C sind A → Kein C ist B',
          '✗ Alle A sind B ⇏ Alle B sind A (Umkehrung)',
          '✗ Einige A sind B + Einige B sind C ⇏ irgendetwas über A und C',
          '✗ Kein A ist B + Kein B ist C ⇏ Kein A ist C',
        ],
      },
      { t: 'text', v: 'Methode: Gegenbeispiel suchen (Venn-Kreise skizzieren). Gibt es eine Welt, in der alle Prämissen stimmen, die Schlussfolgerung aber nicht? Dann folgt sie nicht.' },
      { t: 'text', v: 'True / False / Cannot say: „False“ nur, wenn der Text das Gegenteil belegt. Fehlt die Information → „Cannot say“.' },
      { t: 'trap', v: '„Einige“ heißt „mindestens eins“ – nicht „nicht alle“. Und: Nur der Text zählt, kein Weltwissen.' },
    ],
  },
  {
    id: 'arguments',
    title: 'Annahmen & Argumente',
    emoji: '🔍',
    color: '#818cf8',
    blocks: [
      { t: 'text', v: 'Annahme = unausgesprochene Voraussetzung, ohne die das Argument zusammenbricht.' },
      { t: 'text', v: 'Negations-Test: Dreh die Aussage um. Fällt die Schlussfolgerung dann, war es eine nötige Annahme.' },
      { t: 'text', v: 'Stärken: schließt eine Alternativerklärung aus oder bestätigt den Mechanismus. Schwächen: zeigt eine andere Ursache oder fehlende Vergleichbarkeit.' },
      { t: 'trap', v: 'Fakten, die nur das Thema berühren, aber den Schluss nicht verändern, sind irrelevant – egal wie interessant sie klingen.' },
    ],
  },
  {
    id: 'hb',
    title: 'Hersey-Blanchard-Matrix',
    emoji: '🤝',
    color: '#f472b6',
    blocks: [
      { t: 'text', v: 'Zwei Fragen: 1) Kann die Person die Aufgabe schon? 2) Traut sie es sich zu bzw. will sie (Zuversicht, Motivation)?' },
      {
        t: 'table',
        head: ['Reife', 'Situation', 'Stil'],
        rows: [
          ['R1', 'kann es (noch) nicht, unsicher oder wenig motiviert', 'Tell – klar anweisen, eng begleiten'],
          ['R2', 'kann es noch nicht, ist aber motiviert', 'Sell – anleiten UND erklären'],
          ['R3', 'kann es, ist aber unsicher oder zögerlich', 'Participate – gemeinsam entscheiden, ermutigen'],
          ['R4', 'kann es und will es', 'Delegate – Verantwortung übergeben'],
        ],
      },
      { t: 'text', v: 'Je höher die Reife, desto weniger Anleitung. Beziehung/Unterstützung ist bei R2 und R3 am höchsten.' },
      { t: 'trap', v: 'Die unterstützendste Option ist nicht automatisch richtig: Erfahrene, motivierte Leute nicht mikromanagen – Neue nicht alleinlassen.' },
    ],
  },
  {
    id: 'judgment',
    title: 'Business Judgment',
    emoji: '💼',
    color: '#4ade80',
    blocks: [
      { t: 'text', v: 'Zwei plausible erste Schritte: Die bessere Option packt die Ursache an, nicht das Symptom.' },
      {
        t: 'list',
        v: [
          'Den einen entscheidenden Fakt im Fall suchen – er zeigt auf die Ursache',
          'Erst klären, dann handeln – außer akuter Schaden droht: dann zuerst eindämmen',
          'Betroffene einbinden, bevor teure oder schwer umkehrbare Schritte folgen',
        ],
      },
      { t: 'trap', v: 'Aktionismus (sofort Rabatt, sofort neues Tool, sofort mehr Leute) wirkt entschlossen, behandelt aber oft nur das Symptom.' },
    ],
  },
  {
    id: 'problem',
    title: 'Problem Solving',
    emoji: '🧩',
    color: '#fb923c',
    blocks: [
      { t: 'text', v: 'Terminplanung: Mit der restriktivsten Regel starten (feste Tage, „direkt nach“, Ränder), dann eliminieren. Eine Mini-Tabelle Tag × Option hilft.' },
      { t: 'text', v: 'Regel-Priorität: Regeln von oben nach unten prüfen – die erste zutreffende gewinnt.' },
      { t: 'formula', v: 'Gemeinsame Rate = Rate A + Rate B · Zeit = Menge / Rate' },
      { t: 'example', v: 'A 60/h, B 40/h mit 1 h Rüstzeit, 500 Stück: 1. Stunde 60, danach 100/h → 440 / 100 = 4.4 h → gesamt 5.4 h.' },
      { t: 'text', v: 'Engpass: Eine Linie schafft nur so viel wie ihr langsamster Schritt.' },
      { t: 'trap', v: 'Rüstzeiten, spätere Zugänge und laufende Zuflüsse (z. B. neue Tickets pro Tag) nicht vergessen.' },
    ],
  },
  {
    id: 'fx',
    title: 'Wechselkurse & Einheiten',
    emoji: '💱',
    color: '#60a5fa',
    blocks: [
      { t: 'text', v: '„€1 = $1.10“: Dollar → Euro: durch 1.10 teilen. Euro → Dollar: mal 1.10.' },
      { t: 'example', v: '$550 / 1.10 = €500.' },
      { t: 'text', v: 'Einheiten im Titel prüfen: € thousands vs. € millions. 1 million = 1,000 thousand · 1 billion = 1,000 million.' },
      { t: 'trap', v: 'Den Kurs falsch herum anzuwenden ergibt eine Zahl, die fast immer auch als Option dasteht.' },
    ],
  },
  {
    id: 'time',
    title: 'Zeitstrategie',
    emoji: '⏱️',
    color: '#f87171',
    blocks: [
      {
        t: 'list',
        v: [
          'Ziel: ca. 40–50 Sekunden pro Frage – jede Frage zählt gleich',
          'Erst die Frage lesen, dann gezielt nur die nötigen Zahlen suchen',
          'Überschlagen: Liegen die Optionen weit auseinander, reicht die Größenordnung',
          'Hängst du über 60–90 Sekunden: Tipp abgeben und weiter',
          'Kein Zurück, aber kein Abzug für Falsches → NIE eine Frage leer lassen',
          'Taschenrechner, Stift und Papier bereitlegen (im echten Test erlaubt)',
          'Letzte Minute: alle offenen Fragen schnell antippen',
        ],
      },
      { t: 'trap', v: 'Perfektionismus bei einer schweren Frage kostet dich drei leichte.' },
    ],
  },
];

/** Error categories ("Fehlerarten"). Wrong options carry a tag so stats can show typical mistakes. */
export const ERROR_TAGS = {
  'wrong-base': 'Falsche Basis (durch neuen statt alten Wert geteilt)',
  'pp-vs-percent': 'Prozent und Prozentpunkte verwechselt',
  'unit-error': 'Einheit/Größenordnung verwechselt (Tsd./Mio.)',
  'wrong-denominator': 'Falscher Nenner bzw. falsche Gesamtgröße',
  'wrong-row': 'Falsche Zeile/Spalte abgelesen',
  'markup-vs-margin': 'Aufschlag statt Marge berechnet',
  'missing-cost': 'Kosten- oder Mengenposition vergessen',
  'simple-average': 'Einfacher statt gewichteter Durchschnitt',
  'additive-growth': 'Wachstumsraten addiert statt multipliziert',
  'inverse-rate': 'Wechselkurs falsch herum angewendet',
  'reversed-ratio': 'Verhältnis umgedreht',
  'ignored-variable-cost': 'Variable Kosten ignoriert',
  rounding: 'Falsch gerundet (auf- vs. abrunden)',
  'sign-error': 'Vorzeichen/Richtung vertauscht',
  'wrong-metric': 'Falsche Kennzahl verwendet',
  'calc-slip': 'Rechen- oder Überschlagsfehler',
  'mean-vs-median': 'Mittelwert und Median verwechselt',
  'invalid-inference': 'Ungültiger logischer Schluss',
  'some-all': '„Einige“ wie „alle“ behandelt',
  'outside-knowledge': 'Eigenes Wissen statt Textgrundlage',
  'irrelevant-info': 'Irrelevante Information überbewertet',
  'correlation-causation': 'Korrelation als Kausalität gedeutet',
  'biased-sample': 'Verzerrte Stichprobe übersehen',
  'symptom-not-cause': 'Symptom statt Ursache angegangen',
  'too-supportive': 'Zu weich – zu viel Unterstützung',
  'too-directive': 'Zu direktiv – zu viel Kontrolle',
  'too-hands-off': 'Zu früh delegiert',
  'rule-order': 'Regel-Priorität missachtet',
  'constraint-missed': 'Bedingung übersehen',
  'setup-time': 'Rüstzeit nicht berücksichtigt',
  'scope-shift': 'Antwort verfehlt die eigentliche Frage',
  'unsupported-claim': 'Nicht belegte Aussage als zutreffend gewählt',
  'missed-statement': 'Zutreffende Aussage übersehen',
  timeout: 'Zeit abgelaufen – nicht beantwortet',
} as const;

export type ErrorTag = keyof typeof ERROR_TAGS;

export function tagLabel(tag: string): string {
  return (ERROR_TAGS as Record<string, string>)[tag] ?? tag;
}

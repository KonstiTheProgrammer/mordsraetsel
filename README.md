# Mordsrätsel 🕵️

**Mordoku-Krimirätsel zu zweit – live auf PC, iPad und Handy.**

Setzt die Verdächtigen in den Grundriss eines Herrenhauses, kombiniert die Zeugenaussagen
und findet heraus, wer **allein mit dem Opfer** war.

## Spielen

- **Zu zweit:** „Neuen Raum eröffnen“ → „Einladen“ → Link teilen oder QR-Code mit dem Handy scannen.
  Beide sehen jeden Zug, jede Markierung und den Cursor des anderen sofort.
- **Allein:** „Allein ermitteln“ – der Fortschritt wird im Browser gespeichert.
- Tipp: Über „Zum Home-Bildschirm“ (iPhone/iPad) bzw. „App installieren“ (Android/Chrome) läuft es wie eine App.

## Regeln

1. Jede Person – auch das Opfer – steht auf genau einem Feld. In jeder Reihe und jeder Spalte steht genau eine Person.
2. Auf Tischen, Pflanzen, Regalen, Klavieren, Weinfässern und Herden kann niemand stehen. Stühle, Betten und Teppiche dürfen benutzt werden.
3. „Direkt neben“ = links, rechts, oben oder unten (nicht diagonal). Norden ist oben.
4. Der Täter ist die einzige Person, die mit dem Opfer im selben Raum war.

## Technik

- Reines HTML/CSS/JavaScript ohne Build-Schritt – läuft direkt auf GitHub Pages.
- Live-Sync ohne eigenen Server: Die Geräte tauschen ihren Spielstand über öffentliche MQTT-Broker
  (EMQX und HiveMQ, parallel für Ausfallsicherheit) aus. Konflikte werden per Last-Writer-Wins mit
  Lamport-Uhr aufgelöst, der letzte Stand bleibt als „retained message“ im Raum erhalten.
  Der Raumcode ist das einzige „Passwort“ – teilt ihn nur mit Leuten, mit denen ihr spielen wollt.
- Die 20 Fälle erzeugt `tools/generate.mjs` (Löser mit Eindeutigkeitsprüfung + Schwierigkeitsbewertung):

  ```bash
  node tools/generate.mjs
  ```

- Porträts der Verdächtigen: eigene Vektorgrafiken aus `tools/portraits.mjs` (`node tools/portraits.mjs`).
- Icons: [Phosphor Icons](https://phosphoricons.com) (MIT).

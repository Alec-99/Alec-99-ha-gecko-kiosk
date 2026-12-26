# Gecko-klimaatkaart

Deze optionele Lovelace-kaart toont de gemeten en ingestelde temperatuur. Tik op de titel voor het dialoogvenster. Op een compacte tegel blijft de preset via dat venster bereikbaar. De kaart gebruikt een lokaal HTML-dialoogvenster en heeft geen klimaatpreloader of Android-wijziging nodig.

## Eerst offline bekijken

Genereer vanuit de projectmap een zelfstandig HTML-bestand met fictieve entiteiten en mockservices. Open het bestand in Firefox. Met **Tests starten** controleert de browser onder meer de bediening, grenzen, ontbrekende mogelijkheden, verbindingsverlies, foutmelding en time-out. De test duurt ruim acht seconden. De demo heeft geen toegang tot Home Assistant nodig.

```sh
python3 tests/frontend/climate_demo.py > /tmp/gecko-klimaatdemo.html
python3 -m unittest discover -s tests/ha_gecko_kiosk
```

## Voorbeeldconfiguratie voor een testdashboard

De integratie serveert de map `frontend`. De module in deze branch kan als JavaScript-module worden geregistreerd op `/ha_gecko_kiosk_static/gecko-climate-card.js`. De kaart wordt alleen gebruikt waar dit type expliciet in de dashboardconfiguratie staat. Op een verbonden dashboard verstuurt bediening echte opdrachten naar de opgegeven entiteiten.

```yaml
type: custom:gecko-climate-card
name: Airco
entity: climate.demo
vertical_entity: select.demo_vertical
grid_options:
  columns: 12
  rows: 3
```

- Gebruik voor `vertical_entity` uitsluitend de aparte selectie voor de verticale blaasrichting. De kaart gebruikt de aangeboden opties en `select.select_option`.
- De toegestane standen zijn `heat`, `cool`, `dry`, `fan_only` en `off`. De ventilator ondersteunt `Automatic` en `1` t/m `5`. Alleen ondersteunde waarden zijn bedienbaar. Presets volgen `preset_modes`.
- De accentkleur volgt de bevestigde, beschikbare HVAC-status: oranje (verwarmen), blauw (koelen), turquoise (drogen), groen (ventileren), neutraal grijs (uit/offline). Een lopende opdracht wijzigt de kleur niet optimistisch.
- De temperatuurknoppen vereisen geldige waarden voor `temperature`, `min_temp`, `max_temp` en `target_temp_step`. Controleer ook `supported_features` en de registratie van de overeenkomstige klimaatservices in een geïsoleerde testomgeving.
- De laatst ontvangen status bepaalt de weergave. Een tweede opdracht wacht op een geslaagde serviceaanroep én bijpassende status. Na een fout of acht seconden zonder bevestiging blijft bediening geblokkeerd tot de betreffende entiteit een nieuwe status levert. Er volgt geen automatische herhaling.
- Bij een ontbrekende klimaatentiteit, ongeldige modus of verbroken verbinding is bediening geblokkeerd. Ontbreekt alleen de verticale selectie, dan blijft de klimaatbediening beschikbaar.

Herstel voor een terugkeer naar de eerdere weergave de oorspronkelijke tegel en verwijder de module uit de dashboardresources als geen kaart hem meer gebruikt.

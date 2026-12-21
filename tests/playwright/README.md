# Playwright-controles voor Test

Herhaalbare Playwright-controles voor optie D van de galerij-toegang en de
happy flows van de Test-ervaring. De suite gebruikt alleen synthetische
`@example.invalid`-accounts en `TEST`-data.

Er zijn twee configuraties:

| Commando | Dekking | Resultaat bij een groene run |
| --- | --- | --- |
| `npm run test:gallery-security` | PocketBase API, autorisatie en protected files | 4 tests |
| `npm run test:e2e` | Browser/happy flows van de Angular-UI | 8 tests |
| `npm run test:playwright` | Beide suites achtereenvolgend | 12 tests |

## Voorbereiding

1. Installeer de dependencies vanuit de repo-root met `npm install`.
2. Installeer Chromium voor de browser suite met:

   ```bash
   npx playwright install chromium
   ```

   De API-suite heeft geen browser of browser-download nodig.
3. Vul het gitignored `.env.test`-bestand met:
   - `PB_URL`: alleen `https://pocketbase.nergy.space` of lokale PocketBase op
     `127.0.0.1:8090`/`localhost:8090`.
   - `PB_EMAIL` en `PB_PASSWORD`: een Test-superuser.
   - Optioneel `PB_AUTH_COLLECTION` (standaard `_superusers`).
   - Optioneel `GALLERY_SECURITY_DELAY_MS` (standaard `750`; verhoog bij
     aanhoudende PocketBase-rate limits).
4. Zorg dat de Test-schema's uit optie D bestaan, inclusief de rollen
   `lid`, `bezoeker`, `beheer`, `bestuur`, `admin` en `commissie`, drie groepen
   en minimaal twee spelers.

De suite weigert andere PocketBase-origins. Zij leest geen productie-`.env` en
print geen credentials of tokens.

## API-beveiligingsuite

```bash
npm run test:gallery-security
```

Voor alleen de testlijst zonder requests:

```bash
npm run test:gallery-security -- --list
```

### Stappen en verwachte uitkomsten

1. `beforeAll` maakt vier geïsoleerde voorstellingen en albums: Tovedem,
   Cloos, Mejotos met speler A, en Mejotos zonder cast. Ook een album zonder
   voorstelling en een protected testfoto worden aangemaakt.
2. Veertien testaccounts dekken volwassenen, Mejotos-spelers, ouders/handmatige
   grants, een bezoeker, multi-rollen, `beheer`, `bestuur`, `admin` en
   `commissie`.
3. De toegangsmatrix controleert List en directe `getOne`-requests:
   - Tovedem/Cloos-albums zijn open voor gebruikers uit die groepen.
   - Mejotos is alleen zichtbaar via een niet-lege speler in de cast of een
     expliciete `galerij_voorstellingen`-grant.
   - Een lege `users.speler` matcht nooit een lege cast.
   - `admin`, `bestuur`, `beheer` en multi-rollen zien alles, inclusief het
     album zonder voorstelling.
   - Huidige `commissie`-gedrag: met Tovedem-groep ziet die rol Tovedem en
     Cloos; zonder groep ziet die rol deze testalbums niet.
4. De fototest controleert origineel, thumbnail en `download=1`: eigen token
   geeft HTTP 200; geweigerde gebruiker of ontbrekend token geeft HTTP 403/404.
5. De schrijfrechten testen dat leden geen eigen rol, groep, speler of galerij-
   grant kunnen zetten, dat `beheer` alleen een handmatige grant mag geven, en
   dat alleen de bedoelde rollen voorstellingen/albums wijzigen.
6. `afterAll` verwijdert alle fixtures en controleert dat geen records met de
   run-ID overblijven. De request-context wordt altijd gesloten met `dispose()`.

Verwachte eindresultaat: **4 tests passed**. Bij een rate limit (HTTP 429)
probeert de helper zelf opnieuw met backoff; bij andere fouten faalt de test.
Voer de suite niet parallel uit.

## Browser- en happy-flow-suite

```bash
npm run test:e2e
```

Standaard start deze configuratie zelf `npm start` en gebruikt
`http://localhost:4200`. Een al draaiende lokale server wordt hergebruikt. Om
de gedeployde Test-frontend in plaats van de lokale Angular-code te testen:

```bash
PLAYWRIGHT_FRONTEND_URL=https://tovedem.nergy.space npm run test:e2e
```

De suite start of deployeert de frontend niet zelf. De standaardrun test dus de
huidige lokale code; gebruik de override voor de gedeployde Test-omgeving.

### Dekking

De acht browser-tests controleren:

1. Publieke pagina's laden: home, agenda, contact en privacy.
2. Publieke formulieren laden zonder iets te verzenden: account aanmaken,
   wachtwoord vergeten, lid worden en steunen.
3. Een synthetisch account aanmaken via signup, door naar het profiel gaan en
   het account in Test PocketBase bevestigen.
4. Login, profiel en logout met een bestaande testaccount.
5. De galerij openen, een album kiezen en een protected foto laden.
6. Beheer voorstellingen openen en de dialoog "Wie kan dit zien?" gebruiken.
7. Beheer leden openen, een testaccount zoeken en "Galerij toegang" openen.
8. Een galerijfolder openen en de toegangsdialoog "Wie kan dit zien?" gebruiken.

De E2E-fixtures maken twee voorstellingen, twee albums en drie vaste
testaccounts aan. De signup-test maakt één extra synthetisch account aan; de
opruiming verwijdert ook dat account, ook als de test halverwege faalt.

Verwachte eindresultaat: **8 tests passed**. De eerste welkomsttour wordt in de
loginhelper als gezien gemarkeerd, zodat deze tests niet van tour-timing
afhangen.

## Combined run

```bash
npm run test:playwright
```

Dit draait eerst de API-suite en daarna de browser-suite. Beide gebruiken een
eigen fixture-set en ruimen die na afloop op.

## CI en pre-productie

De herbruikbare workflow `.github/workflows/playwright-check.yml` voert dit
combined commando uit. Beide productiepaden (`pipeline.yml` en
`replace_pbhooks_production.yml`) gebruiken deze workflow als verplichte gate.
In CI worden de volgende repository-secrets verwacht:

- `TEST_PB_EMAIL`
- `TEST_PB_PASSWORD`

Het zijn Test-PocketBase-superuser-credentials. De workflow gebruikt expliciet
`https://pocketbase.nergy.space` en start de lokale Angular-frontend; er worden
geen productie-credentials of productie-PocketBase gebruikt.

## Bewuste grenzen en open controles

- **Reserveren verzenden** is niet automatisch opgenomen: de PocketBase-hook
  `reserveringen-emails.pb.js` kan een echt bevestigingsmail versturen.
- **Contact, lid-worden en steunen verzenden** is niet automatisch opgenomen:
  die flows kunnen mails versturen; contact gebruikt ook reCAPTCHA. Hun
  pagina's en formulieren worden alleen geladen.
- **Wachtwoord resetten/vergeten verzenden** is niet automatisch opgenomen om
  geen resetmails te versturen.
- De browser-test opent een foto, maar test niet de client-side ZIP-download.
  De protected download-URL zelf wordt wel in de API-suite gecontroleerd.
- Echte speler-, ouder- en castgegevens worden niet automatisch ingevuld of
  geraden. Die datacontrole blijft een handmatige Test-actie.
- De gedeployde Test-frontend is niet door deze suite bijgewerkt; kies expliciet
  de override hierboven als je die wilt controleren.

Bij een afgebroken run kunnen fixtures achterblijven. Verwijder dan alleen
records met de betreffende run-ID; controleer daarna de Test-tellingen.

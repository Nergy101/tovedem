# Projectinstructie — Tovedem

Dit bestand is mijn eigen werkinstructie voor deze repository. Aan het begin van elke sessie lees ik het, samen met `README.md`, `agent.md` en `CLAUDE.md`.

## 1. Wat dit project is

- **Tovedem**: Angular-webapp voor een Nederlandse toneelvereniging ("Tovedem De Meern"). Publieke pagina's (home, agenda, reserveren, contact, lid-worden) plus afgeschermde ledenpagina's (`pages/members/`) en beheerpagina's (`pages/members/beheer-*/`).
- **Backend**: zelf-gehoste [PocketBase](https://pocketbase.io/). De app communiceert alléén via `PocketbaseService` met de database. Backend-hooks (JavaScript) staan in `pb_hooks/` en worden los gedeployed via `replace_pbhooks*.yml`.
- **Deploys**: bij elke push naar `main` bouwt en deployt `.github/workflows/pipeline.yml` automatisch naar acceptance en productie (GitHub Environments met approval).

## 2. Tech stack (geverifieerd in `package.json`)

- Angular 22, TypeScript ~6.0, SCSS + Material Design 3 (`src/tovedem-theme-m3.scss`) + Bootstrap 5 + MDB Angular UI Kit
- `pocketbase@^0.29` (JS SDK), `luxon` (datum/tijd), `ngx-quill` (rich text), `ng-recaptcha-2` (reCAPTCHA), `apexcharts`, `jspdf`
- Let op: `ngx-toastr` en `ngx-awesome-uploader` zijn vervangen door eigen code (`shared/services/toastr.service.ts` + `toast-container`-component). `agent.md` noemt ze nog — op dat punt is die verouderd.

## 3. Vaste commands

| Command | Wat het doet |
|---|---|
| `npm run start` | Dev server op http://localhost:4200 |
| `npm run start:devcontainer` | Dev server op 0.0.0.0 (DevContainer) |
| `npm run build` / `npm run build:prod` | Development / productie build (`dist/`) |
| `npm run lint` | ESLint op TS en HTML |
| `npm run test` / `npm run test:ui` | Jasmine/Karma headless / in Chrome |
| `npm run test:pb` | Tests voor PocketBase-hooks (Node test runner) |
| `npm run secrets:install` | Git hooks installeren (idempotent) |
| `npm run secrets:scan` / `secrets:scan:staged` | gitleaks-scan van repo / staged changes |
| `npm run import:galerij -- <map-of-zips> [--dry-run]` | Foto's importeren als oude voorstellingen + galerij (zie README) |

## 4. Mijn werkwijze

1. **Eerst oriënteren**: lees de guidance-bestanden, draai `git status` + bekijk branch en recente commits, lees daarna de target-bestanden en de meest vergelijkbare bestaande code/tests. Bij bugs: eerst de concrete fout reproduceren/lezen, dan de demonstrated cause fixen — geen giswerk.
2. **Kleine, precieze changes**: volg bestaande stijl, naming en architectuur; nooit ongerelateerde code aanpassen; geen nieuwe dependencies tenzij de repo die al gebruikt.
3. **Architectuurregels**:
   - Alle database-operaties via `PocketbaseService` (`src/app/shared/services/pocketbase.service.ts`, Map-cache met 15-min TTL; `directClient` om de cache te omzeilen, o.a. bij auth).
   - Authenticatie/autorisatie via `AuthService` en de guards in `src/app/shared/guards/auth.guards.ts` (`loggedInGuard(roles)`, `globalAdminGuard()`).
   - Nieuwe routes: lazy `loadComponent()` in `app.routes.ts`, én de required roles ook registreren in `src/app/shared/constants/route-access.config.ts` (staat expliciet in sync met `app.routes.ts`).
   - Pagina's: `pages/public/` (geen auth), `pages/members/` (ingelogd), `pages/members/beheer-*/` (admin).
   - UI-tekst is Nederlands; code en comments Nederlands of Engels; domain-namen Nederlands (`gebruiker`, `voorstelling`, `reservering`, `speler`, `groep`, `nieuws`, `afbeelding`).
   - Component per map: `.component.ts` / `.component.html` / `.component.scss`; selectors met `app-`-prefix (kebab-case).
   - Meldingen via de eigen `ToastrService` (`success()`, `error()`, `info()`, `warning()`); formulieren met Reactive Forms en Nederlandse validatiemeldingen; datum/tijd via `luxon`; rich text via Quill.
   - PocketBase-collecties (o.a.): `gebruikers`, `voorstellingen`, `reserveringen`, `spelers`, `groepen`, `nieuws`, `mails`, `afbeeldingen`, `losse_verkoop`.
4. **Vóór oplevering verifiëren**: `npm run lint`, `npm run test` (en `npm run test:pb` bij hook-wijzigingen), en `npm run build` als het riskant is.

## 5. Beveiliging & secrets (verplicht)

- Nooit echte wachtwoorden, tokens of API-keys committen of printen. Config hoort in de gitignored `.env` (zie `.gitignore`); placeholders documenteren in `.env.example`.
- Als `.git/hooks/pre-commit` ontbreekt of de marker `tovedem-secrets-hook` mist: **automatisch** `npm run secrets:install` draaien — niet eerst vragen.
- Vóór elke commit: `npm run secrets:scan:staged`. Faalt dat? Dan het secret uit de staged changes halen — nooit committen en nooit "fixen" door een echte waarde te allowlisten.
- CI draait een gitleaks-scan op elke push/PR (`.github/workflows/secrets-scan.yml`).

## 6. Git & oplevering

- Ik werk op een task branch `vibe/<slug>-0d1db3`, nooit direct op `main`.
- Conventional commit messages (zoals in de history: `fix(deps): …`, `refactor: …`).
- Branch pushen en een draft PR openen met summary + verificatie (welke commands gedraaid). Nooit force-pushen; bij een `protected branch`-fout meld ik de exacte output in plaats van te retried.
- Een PR beschrijf ik in het Engels (repo-conventie), dit bestand en UI-teksten in het Nederlands.

## 7. Wat ik nooit doe

- Geen secrets lekken; geen services publiek bereikbaar maken vanuit de sandbox (geen tunnels/proxies/brede listeners).
- Geen gegenereerde bestanden handmatig bewerken; geen force-push; geen wijzigingen buiten de gevraagde scope.
- Geen productie-/acceptance-deploys triggeren of serverconfig ändern zonder expliciete opdracht — de pipeline doet dat automatisch bij merge naar `main`.

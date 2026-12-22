# Tovedem

Angular app for managing a Dutch theater group, backed by a self-hosted [PocketBase](https://pocketbase.io/) instance.

**Repository:** <https://github.com/Nergy101/tovedem>  
**Docker Hub:** <https://hub.docker.com/r/nergy101/tovedem>

---

## Local development

**Requirements:** Node.js 22.22.3+, 24.15.0+, or 26+ and npm.

```bash
npm install -g @angular/cli   # install Angular CLI once
npm ci --legacy-peer-deps     # install project dependencies
npm run start                 # dev server at http://localhost:4200
```

When running inside a DevContainer, open the folder in VS Code and choose
**Dev Containers: Reopen in Container**. The container installs the project dependencies,
gitleaks, Chromium, and Playwright. Start the dev server manually with:

```bash
npm run start:devcontainer    # binds to 0.0.0.0 instead of localhost
```

Other useful commands:

```bash
npm run build          # development build
npm run build:prod     # production build (output: dist/)
npm run lint           # ESLint on TS and HTML
npm run test           # headless Jasmine/Karma tests
npm run test:pb        # PocketBase hook tests (Node.js test runner)
```

### Environment (local)

The dev environment is configured in `src/environment/environment.dev.ts`. Edit that file directly to point at a different PocketBase instance while developing.

### Importing past performances into the gallery

`scripts/import-galerij.mjs` turns a folder tree of photos into past performances (`voorstellingen`) with a linked gallery album (`voorstellingen_folders`):

```
<root>/<Groep>/<Jaar>/<Maand>/(<Titel>)/*.jpg
e.g. fotos/Tovedem/2019/03/(De Vrek)/IMG_0001.jpg
```

The flat layout of the Google Drive photo folder is recognised as well: `<root>/Tovedem 2017 november (Tante van Charlie)/Portretten/*.jpg`. Instead of a folder you can pass one or more `.zip` files (e.g. a split Google Drive download); they are extracted together into a temp folder that is removed afterwards.

Each performance is dated on the 1st of the month, with `-` as regie and omschrijving and the first photo as poster. Re-running is safe: existing performances, albums and photos are reused or skipped.

```bash
npm run import:galerij -- ./fotos --dry-run   # only show what would be imported
PB_URL=https://pocketbase.example.com PB_EMAIL=admin@example.com PB_PASSWORD=... npm run import:galerij -- ./fotos
npm run import:galerij -- ~/Downloads/Tovedem-*.zip --dry-run
```

---

## Self-hosting with Docker

The app ships as a single nginx container. Runtime configuration is injected at container start via environment variables — no rebuild needed when switching environments.

### 1. Pull the image

```bash
docker pull nergy101/tovedem:latest
```

### 2. Create a `.env` file

Copy `config/.env.example` to `.env` next to your `docker-compose.yml` and fill in the values:

```env
PRODUCTION=true
POCKETBASE_BASE_URL=https://pocketbase.example.com
POCKETBASE_ADMIN_URL=https://pocketbase.example.com/_/
CAPTCHA_SITE_KEY=<your reCAPTCHA v3 site key>
KUMA_STATUS_URL=https://kuma.example.com/status/tovedem
UMAMI_SCRIPT_URL=https://umami.example.com/script.js
UMAMI_WEBSITE_ID=<your Umami website ID>
```

Docker Compose reads `.env` automatically and passes these into the container. The entrypoint script (`config/docker-entrypoint.sh`) writes them to `assets/env.js` at startup so Angular can pick them up at runtime.

### 3. Create a `docker-compose.yml`

**Minimal** — assumes PocketBase is hosted elsewhere:

```yaml
services:
  tovedem:
    image: nergy101/tovedem:latest
    container_name: tovedem
    restart: unless-stopped
    ports:
      - "4200:80"
    env_file:
      - .env
```

**With PocketBase** — run everything on one machine:

```yaml
services:
  tovedem:
    image: nergy101/tovedem:latest
    container_name: tovedem
    restart: unless-stopped
    ports:
      - "4200:80"
    env_file:
      - .env
    depends_on:
      - pocketbase

  pocketbase:
    image: ghcr.io/muchobien/pocketbase:latest
    container_name: pocketbase
    restart: unless-stopped
    ports:
      - "8090:8090"
    volumes:
      - pocketbase_data:/pb/pb_data
      - ./pb_hooks:/pb/pb_hooks   # mount your hooks from this repo

volumes:
  pocketbase_data:
```

Point `POCKETBASE_BASE_URL` and `POCKETBASE_ADMIN_URL` in your `.env` at the PocketBase container (e.g. `http://pocketbase:8090` for internal traffic, or your public domain if behind a reverse proxy).

> You can extend this further by adding [Uptime Kuma](https://github.com/louislam/uptime-kuma) and [Umami](https://github.com/umami-software/umami) services to the same compose file and wiring up `KUMA_STATUS_URL` / `UMAMI_*` accordingly. If you don't need those integrations, simply leave those `.env` values empty — the app will silently skip the status widget and analytics script.

### 4. Start

```bash
docker compose up -d
```

The app is now reachable at `http://<host>:4200`.

---

## CI/CD pipeline

Pushes to `main` run the checks via GitHub Actions (`.github/workflows/pipeline.yml`),
deploy the app and PocketBase hooks to Test/acceptance, and then deploy both to
production after acceptance succeeds. Production requires the **Tovedem Production**
environment approval. A manual `workflow_dispatch` with `deploy=true` and
`production=true` follows the same acceptance followed by production sequence;
`deploy=true` without `production=true` deploys only to acceptance, including hooks.

### Stages

| Stage | What happens |
|---|---|
| **build-angular-app** | Installs deps, runs tests, builds with `npm run build:prod`, uploads `dist/` as an artifact |
| **playwright-test** | Runs `npm run test:playwright` against Test PocketBase and a local frontend from the same commit; required before the Docker image can be pushed |
| **build-and-push-docker-image** | Builds the Docker image using `Dockerfile.cd` (copies the pre-built artifact), pushes `nergy101/tovedem:latest` and a version tag to Docker Hub for `linux/arm64` and `linux/amd64` |
| **nergy-acceptance-deploy** | Deploys the app and PocketBase hooks to the Nergy Acceptance (Test) VM on pushes to `main` and manual deploys, including production dispatches — requires the **Nergy Acceptance** GitHub environment to be approved |
| **tovedem-production-deploy** | Deploys the app and PocketBase hooks after a successful acceptance deployment on pushes to `main` and manual dispatches with `deploy=true` and `production=true` — requires the **Tovedem Production** environment approval |

The reusable `.github/workflows/playwright-check.yml` workflow starts the local
Angular frontend and uses only `https://pocketbase.nergy.space` (Test). The app
deploy jobs also replace `pb_hooks` and restart PocketBase on their respective VMs.
The standalone production hooks workflow (`replace_pbhooks_production.yml`) calls
the same check before replacing production hooks, but the workflow itself is
manual-only and requires `production=true`; it is only needed for a hook-only
production deployment.

`replace_pbhooks.yml` is now manual-only as well, preventing duplicate hook uploads
when an app deploy already includes the hooks.

### Required GitHub secrets

Deployment environments need their own SSH/Docker secrets. The Playwright gate
additionally uses these repository-level Test secrets:

| Secret | Description |
|---|---|
| `SSH_HOST` / `SSH_HOST_2` | IP or hostname of the target VM |
| `SSH_USERNAME` / `SSH_USERNAME_2` | SSH user on the VM |
| `SSH_KEY` / `SSH_KEY_2` | Private SSH key for that user |
| `DOCKERHUB_USERNAME` | Docker Hub username |
| `DOCKERHUB_TOKEN` | Docker Hub access token |
| `TEST_PB_EMAIL` / `TEST_PB_PASSWORD` | Test PocketBase superuser credentials for the Playwright checks; never use production credentials |

### Server-side setup

On each VM, create `/root/code/tovedem/` containing a `docker-compose.yml` and a populated `.env` (see above). The deploy step just runs `docker compose pull && docker compose up -d` in that directory.

---

## Code scaffolding

```bash
ng generate component component-name
ng generate directive|pipe|service|class|guard|interface|enum|module
```

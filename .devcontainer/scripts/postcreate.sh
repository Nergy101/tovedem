#!/usr/bin/env bash
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Configuring Git Repository...${NC}"
# Mark git repository as safe for VS-Code
git config --global --add safe.directory '*'
# Also repairs ownership left by older root-based containers.
sudo chown -R node:node .

echo -e "${BLUE}Installing gitleaks...${NC}"
bash .devcontainer/scripts/install-gitleaks.sh

echo -e "${BLUE}Install npm dependencies...${NC}"
npm ci --legacy-peer-deps

echo -e "${BLUE}Installing git hooks...${NC}"
npm run secrets:install

echo -e "${BLUE}Installing browser dependencies...${NC}"
# Karma uses CHROME_BIN; Playwright uses its own Chromium download.
sudo apt-get update
sudo apt-get install -y chromium
sudo install -m 0755 .devcontainer/scripts/chromium-no-sandbox.sh /usr/local/bin/chromium-no-sandbox
npx playwright install --with-deps chromium

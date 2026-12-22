#!/usr/bin/env bash
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Configuring Git User...${NC}"

# Check GitHub authentication status without printing the token.
if gh auth status; then
    echo -e "${GREEN}Git authentication status is positive. No need to login.${NC}"
else
    echo -e "${YELLOW}GitHub CLI is not authenticated. Run 'gh auth login' manually when needed.${NC}"
fi

echo "run 'gh auth status' to see more details."
echo ''
echo -e "${BLUE}Start the dev server manually with: npm run start:devcontainer${NC}"

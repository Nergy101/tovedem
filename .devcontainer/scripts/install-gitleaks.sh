#!/usr/bin/env bash
# Install a pinned gitleaks binary for the dev container's pre-commit hook.
set -euo pipefail

if command -v gitleaks >/dev/null 2>&1; then
  echo "gitleaks is already installed: $(gitleaks version)"
  exit 0
fi

VERSION="8.30.1"
case "$(uname -m)" in
  x86_64|amd64)
    ASSET="linux_x64"
    ;;
  aarch64|arm64)
    ASSET="linux_arm64"
    ;;
  *)
    echo "Unsupported architecture for gitleaks: $(uname -m)" >&2
    exit 1
    ;;
esac

ARCHIVE="gitleaks_${VERSION}_${ASSET}.tar.gz"
BASE_URL="https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

curl -fsSL "$BASE_URL/$ARCHIVE" -o "$TMP_DIR/$ARCHIVE"
curl -fsSL "$BASE_URL/gitleaks_${VERSION}_checksums.txt" -o "$TMP_DIR/checksums.txt"

EXPECTED="$(awk -v file="$ARCHIVE" '$2 == file {print $1}' "$TMP_DIR/checksums.txt")"
if [ -z "$EXPECTED" ]; then
  echo "Could not find a checksum for $ARCHIVE" >&2
  exit 1
fi
ACTUAL="$(sha256sum "$TMP_DIR/$ARCHIVE" | awk '{print $1}')"
if [ "$ACTUAL" != "$EXPECTED" ]; then
  echo "Checksum mismatch for $ARCHIVE" >&2
  exit 1
fi

tar -xzf "$TMP_DIR/$ARCHIVE" -C "$TMP_DIR"
if [ "$(id -u)" -eq 0 ]; then
  install -m 0755 "$TMP_DIR/gitleaks" /usr/local/bin/gitleaks
else
  sudo install -m 0755 "$TMP_DIR/gitleaks" /usr/local/bin/gitleaks
fi

echo "Installed gitleaks $(gitleaks version)"

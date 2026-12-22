#!/usr/bin/env bash
# Docker Desktop can block Chrome's namespace sandbox. Karma runs in a
# disposable development container, so use the container-safe flags here.
exec /usr/bin/chromium --no-sandbox --disable-dev-shm-usage "$@"

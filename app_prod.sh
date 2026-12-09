#!/bin/bash
# Production launcher: serve the prebuilt frontend + backend.
set -e
cd "$(dirname "$0")"
exec ./app.sh --prod

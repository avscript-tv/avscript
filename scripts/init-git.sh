#!/usr/bin/env bash
set -euo pipefail

echo "Initializing Git repository on branch 'main'..."
git init -b main
git add .
git commit -m "Initial commit: AVScript v2 + setup"
echo "Done. You are on branch 'main'."


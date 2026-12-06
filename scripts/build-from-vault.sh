#!/bin/bash
# Mac의 실제 Obsidian 볼트를 읽어 웹 스터디북(dist/)을 만든다.
#   ./scripts/build-from-vault.sh          # 빌드
#   ./scripts/build-from-vault.sh --serve  # 빌드 후 http://localhost:4321 미리보기
set -euo pipefail
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
export CONTENT_DIR="${OBSIDIAN_VAULT:-$HOME/Documents/Obsidian Vault}"
cd "$REPO_DIR"
[ -d node_modules ] || npm install
node build/build.mjs
if [ "${1:-}" = "--serve" ]; then node build/serve.mjs; fi

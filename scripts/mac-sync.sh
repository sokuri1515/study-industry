#!/bin/bash
# Obsidian(vault/) <-> GitHub 양방향 동기화. Mac에서 launchd로 주기 실행하거나 직접 실행.
#   ./scripts/mac-sync.sh
# - 원격(main)의 새 리서치 노트를 받아오고(pull), 내가 Obsidian에서 쓴 노트를 올린다(push).
set -euo pipefail
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BRANCH="${SYNC_BRANCH:-main}"
cd "$REPO_DIR"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# 1) 내 변경사항 커밋 (vault 폴더만)
if [ -n "$(git status --porcelain -- vault)" ]; then
  git add -A -- vault
  git commit -q -m "vault: Obsidian 동기화 $(date '+%Y-%m-%d %H:%M')" -- vault
  log "로컬 변경 커밋"
fi

# 2) 원격 변경 받기 (충돌 시 중단하고 알림)
git fetch -q origin "$BRANCH"
if ! git rebase -q --autostash "origin/$BRANCH"; then
  git rebase --abort || true
  log "⚠️ 충돌 발생 — 수동 해결 필요 (cd $REPO_DIR && git status)"
  osascript -e 'display notification "충돌이 발생했어요. 터미널에서 확인하세요." with title "산업공부 동기화"' 2>/dev/null || true
  exit 1
fi

# 3) 올리기
if [ -n "$(git log "origin/$BRANCH..HEAD" --oneline)" ]; then
  git push -q origin "HEAD:$BRANCH"
  log "push 완료"
fi
log "동기화 완료"

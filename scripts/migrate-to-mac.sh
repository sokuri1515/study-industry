#!/bin/bash
# 이 저장소의 vault/ 내용을 Mac의 실제 Obsidian 볼트로 옮긴다 (1회성).
# vault/ 는 실제 볼트와 같은 폴더 구조(00_Inbox, 03. RESOURCE/...)라서 그대로 겹쳐 넣으면 된다.
# 이미 볼트에 있는 파일은 덮어쓰지 않는다.
#
#   ./scripts/migrate-to-mac.sh            # 미리보기(dry-run) — 무엇이 복사될지 보여줌
#   ./scripts/migrate-to-mac.sh --apply    # 실제 복사
set -euo pipefail
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VAULT="${OBSIDIAN_VAULT:-$HOME/Documents/Obsidian Vault}"
[ -d "$VAULT" ] || { echo "볼트를 찾을 수 없음: $VAULT  (OBSIDIAN_VAULT=경로 로 지정)"; exit 1; }

OPTS=(-av --ignore-existing --exclude '.gitkeep' --exclude '.DS_Store')
if [ "${1:-}" != "--apply" ]; then
  echo "🔎 미리보기 — 실제로 복사하려면 --apply"
  OPTS+=(--dry-run)
fi
rsync "${OPTS[@]}" "$REPO_DIR/vault/" "$VAULT/"

if [ "${1:-}" = "--apply" ]; then
  echo
  echo "✅ 복사 완료 → $VAULT"
  echo "   이미 같은 이름이 있어서 건너뛴 파일은 위 목록에 없습니다. 필요하면 직접 비교하세요."
  echo "   다음: Claude에게 MAC_이관_가이드.md 의 '이관 후 요청' 문구를 그대로 요청하세요."
fi

#!/bin/bash
# Mac 초기 설정: vault/ 를 Obsidian 볼트 안에 심볼릭 링크로 연결하고, 10분마다 자동 동기화를 등록한다.
#   ./scripts/install-mac.sh "/Users/나/Obsidian/MyVault" [링크폴더이름]
set -euo pipefail
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VAULT="${1:?사용법: ./scripts/install-mac.sh <Obsidian 볼트 경로> [폴더이름]}"
NAME="${2:-30_Resources/산업공부}"
TARGET="$VAULT/$NAME"

mkdir -p "$(dirname "$TARGET")"
if [ -e "$TARGET" ]; then echo "이미 존재: $TARGET (건너뜀)"; else ln -s "$REPO_DIR/vault" "$TARGET"; echo "✅ 링크 생성: $TARGET -> $REPO_DIR/vault"; fi

PLIST="$HOME/Library/LaunchAgents/com.study-industry.sync.plist"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.study-industry.sync</string>
  <key>ProgramArguments</key><array><string>$REPO_DIR/scripts/mac-sync.sh</string></array>
  <key>StartInterval</key><integer>600</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$REPO_DIR/.sync.log</string>
  <key>StandardErrorPath</key><string>$REPO_DIR/.sync.log</string>
</dict></plist>
PL
launchctl unload "$PLIST" 2>/dev/null || true
launchctl load "$PLIST"
echo "✅ 10분마다 자동 동기화 등록 (로그: $REPO_DIR/.sync.log)"
echo "   해제: launchctl unload $PLIST"

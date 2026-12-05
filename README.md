# 📚 산업 공부 노트

투자를 위한 산업별 공부를 **Obsidian에서 쌓고**, **인터랙티브 웹 스터디북으로 읽는** 시스템.

```
 ┌─────────────── Mac ───────────────┐          ┌──────── GitHub ────────┐          ┌──── 웹 ────┐
 │ Obsidian 볼트                      │  sync    │ vault/ (마크다운)       │  Actions │ 인터랙티브  │
 │  └ 30_Resources/산업공부 ──symlink──┼─────────▶│                        ├─────────▶│ 스터디북    │
 │     (= 이 저장소의 vault/)          │◀─────────┤ Claude 리서치 노트 push │  build   │ (Pages)    │
 └────────────────────────────────────┘ 10분마다 └────────────────────────┘          └────────────┘
```

- **모든 지식은 Obsidian 마크다운**(`vault/`)에만 존재한다. 웹사이트는 그걸 읽어서 만든 결과물일 뿐.
- 내가 Obsidian에서 쓴 노트 → 자동 push → 사이트에 반영
- Claude에게 리서치를 시키면 → `vault/`에 노트로 커밋 → 내 Obsidian에 자동으로 들어옴

## 웹 스터디북 기능

| 기능 | 설명 |
|---|---|
| 서재 / 책 / 챕터 | `01_산업/<산업>/` 폴더 하나가 책 한 권. 표지·목차·이전/다음 |
| 읽기 진행률 | 챕터 끝까지 읽으면 자동 완료 체크, 책별 진행 바, "이어 읽기" |
| 용어 팝오버 | `[[용어]]` 링크에 마우스 오버 → 정의 미리보기 (Obsidian 페이지 미리보기처럼) |
| 퀴즈 | ` ```quiz ` — 즉시 채점, 해설, 결과 저장 |
| 차트 | ` ```chart ` — 라인/바, 툴팁, 범례 토글, 이벤트 마커 |
| 시나리오 계산기 | ` ```calc ` — 슬라이더로 가정 바꾸면 결과 즉시 계산 |
| 플래시카드 · 연표 · 비교표 | ` ```cards ` ` ```timeline ` ` ```compare ` |
| 다이어그램 | ` ```mermaid ` (Obsidian과 동일) |
| 콜아웃 | `> [!key]` `> [!invest]` `> [!risk]` … 접기(`-`) 지원 |
| 백링크 · 지식 그래프 · 태그 | 노트 간 연결을 웹에서 탐색 |
| 검색 | `/` 또는 `⌘K` |
| 다크 모드 · 모바일 | 지원 |

인터랙티브 블록은 **Obsidian에서는 코드블록으로 보이고**, 웹에서는 위젯으로 동작한다. 문법은 `vault/99_Templates/인터랙티브-블록-예시.md`.

## Mac 설정 (1회)

```bash
# 1) 저장소 받기 (Obsidian 볼트 바깥 아무 곳)
git clone https://github.com/sokuri1515/study-industry.git ~/dev/study-industry
cd ~/dev/study-industry

# 2) vault/ 를 내 Obsidian 볼트 안에 연결 + 10분마다 자동 동기화 등록
./scripts/install-mac.sh "$HOME/경로/내Obsidian볼트" "30_Resources/산업공부"
```

이제 Obsidian 좌측에 `30_Resources/산업공부` 폴더가 보인다. 그 안에서 평소처럼 쓰면 된다.

- 수동 동기화: `./scripts/mac-sync.sh`
- Obsidian 템플릿: 설정 → 코어 플러그인 → 템플릿 → 템플릿 폴더를 `30_Resources/산업공부/99_Templates`로
- 기존 볼트의 노트도 쓰고 싶다면: 해당 노트를 `산업공부/00_Inbox`로 옮기거나 복사하면 Claude와 웹사이트 모두에서 쓸 수 있다.

> **대안**: 볼트 전체를 Git으로 관리하고 싶다면 볼트 루트를 이 저장소로 만들고 `site.config.json`의 `contentDir`을 볼트 경로로 바꾸면 된다. 공개하기 싫은 노트는 `publish: false`.

## Claude로 리서치하기

Claude Code(클라우드/로컬)에서 이 저장소를 열고 이렇게 요청하면 된다:

- "2차전지 산업 책 만들어줘" → `01_산업/2차전지/` 에 챕터·퀴즈·차트까지 작성
- "00_Inbox에 있는 조선 관련 노트들 정리해서 조선 책에 반영해줘"
- "삼성전기 기업 노트 만들고 MLCC 용어 추가해줘"
- "반도체 4장 체크리스트에 이번 분기 실적 반영해줘"

Claude는 `CLAUDE.md`의 규칙(폴더 구조, frontmatter, 출처 표기, 인터랙티브 블록)을 따른다. 클라우드 세션은 별도 브랜치에 push하므로, 확인 후 `main`에 병합하면 Mac 동기화로 내 Obsidian에 들어온다.

## 웹 배포

`main`에 push하면 `.github/workflows/deploy.yml`이 GitHub Pages로 배포한다.
저장소 Settings → Pages → Source를 **GitHub Actions**로 설정. (비공개 저장소의 Pages는 유료 플랜 필요 — 무료라면 Cloudflare Pages/Netlify에 저장소 연결, build: `npm run build`, output: `dist`.)

로컬 미리보기:
```bash
npm install
npm run dev     # http://localhost:4321
```

## 구조

```
vault/              ← Obsidian 노트 (유일한 원천)
  00_Inbox/         리서치 원문·요약 (정리 전)
  01_산업/<산업>/    책 표지 + 챕터
  02_용어/          용어 노트 (팝오버)
  03_기업/          기업 노트
  99_Templates/     Obsidian 템플릿 (빌드 제외)
  _attachments/     이미지·PDF
build/              마크다운 → HTML 변환기 (위키링크·콜아웃·임베드·태그·인터랙티브 블록)
site/               웹 스타일·스크립트
scripts/            Mac 동기화
CLAUDE.md           Claude 작업 규칙
```

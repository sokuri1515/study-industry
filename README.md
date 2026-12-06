# 📚 산업 공부 노트

투자를 위한 산업별 공부를 **Obsidian 볼트에 쌓고**, **인터랙티브 웹 스터디북으로 읽는** 도구.

- 지식의 원천은 Mac의 Obsidian 볼트(`~/Documents/Obsidian Vault`, PARA 구조)다.
- 이 저장소는 그 볼트를 읽어 웹 스터디북을 만드는 **빌드 도구**와, 클라우드에서 작업할 때 쓰는 **임시 작업 공간 `vault/`** 로 이루어진다.
- `vault/`는 실제 볼트와 같은 폴더 구조라서 Mac으로 옮길 때 겹쳐 복사하면 된다 → [MAC_이관_가이드.md](MAC_이관_가이드.md)

```
 클라우드 Claude ──쓰기──▶ 저장소 vault/ ──migrate-to-mac.sh──▶ Mac Obsidian 볼트
                                                                  │  ▲
                                               Mac Claude ──쓰기──┘  │
                                                                  ▼  │
                                              build-from-vault.sh ──▶ 웹 스터디북(dist/)
```

## 현재 들어 있는 책

| 책 | 챕터 |
|---|---|
| 🔬 반도체 — 메모리 사이클과 AI | 산업 지도 · 메모리 사이클 · HBM과 AI 서버 · 투자 체크리스트 |
| 📡 통신·네트워크 — 통신사, 장비, AI 데이터센터 연결 | 산업 지도 · 통신서비스 비즈니스 모델 · 통신장비 사이클과 6G · AI 데이터센터 네트워크 · 투자 체크리스트 |

용어 28개, 기업 17개, 리서치 원문 요약 5개(`00_Inbox`)가 함께 들어 있다.

## 웹 스터디북 기능

| 기능 | 설명 |
|---|---|
| 서재 / 책 / 챕터 | 노트 frontmatter `type: book/chapter` + `industry`로 책 구성. 표지·목차·이전/다음 |
| 읽기 진행률 | 챕터 끝까지 읽으면 자동 완료, 책별 진행 바, "이어 읽기" |
| 용어 팝오버 | `[[용어]]` 링크에 마우스 오버 → 정의 미리보기 |
| 퀴즈 · 차트 · 계산기 | ` ```quiz ` ` ```chart ` ` ```calc ` — 즉시 채점, 툴팁 차트, 슬라이더 시나리오 |
| 카드 · 연표 · 비교표 | ` ```cards ` ` ```timeline ` ` ```compare ` |
| 다이어그램 · 콜아웃 | ` ```mermaid `, `> [!key]` `> [!invest]` `> [!risk]` (접기 지원) |
| 출처 노트 | 챕터 `sources`에 연결된 `00_Inbox` 원문 요약도 함께 게시 |
| 백링크 · 지식 그래프 · 태그 · 검색(`/`) · 다크 모드 | |

인터랙티브 블록은 Obsidian에서는 코드블록으로 보이고 웹에서만 위젯이 된다. 문법: `vault/03. RESOURCE/투자/산업공부/_templates/인터랙티브-블록-예시.md`

**웹에 나오는 범위**: `site.config.json`의 `include`(기본 `03. RESOURCE/투자/산업공부`) 아래 노트 + 그 노트들이 링크한 노트. 볼트의 다른 개인 노트는 포함되지 않는다. 숨기려면 frontmatter `publish: false`.

## 사용법

```bash
npm install
npm run check        # 링크 · YAML 검증
npm run dev          # 저장소 vault/로 빌드 + http://localhost:4321

# Mac에서 실제 볼트로
./scripts/migrate-to-mac.sh [--apply]      # vault/ → 볼트 (덮어쓰지 않음)
./scripts/build-from-vault.sh --serve      # 볼트로 빌드 + 미리보기
```

Claude에게 요청하는 예:
- "2차전지 산업 책 만들어줘"
- "통신·네트워크 책 4장에 이번 분기 아리스타 실적 반영해줘"
- "00_Inbox에 있는 조선 관련 노트 정리해서 조선 책으로 만들어줘"

Claude는 `CLAUDE.md`의 규칙(폴더, frontmatter, 출처 노트, 인터랙티브 블록)을 따른다.

## 배포 (선택)

`dist/`는 순수 정적 파일이다. Cloudflare Pages / Netlify에 올리거나, 저장소 `vault/` 기준으로는 `.github/workflows/deploy.yml`(GitHub Pages)이 `main` push 시 배포한다. 비공개 저장소의 GitHub Pages는 유료 플랜이 필요하다.

## 구조

```
vault/                 ← 클라우드 작업 공간 (실제 볼트와 같은 구조)
build/                 ← 마크다운 → HTML 변환기
site/                  ← 웹 스타일 · 스크립트
scripts/               ← Mac 이관 · 볼트 빌드
site.config.json       ← 공개 범위(include) 등
CLAUDE.md              ← Claude 작업 규칙
MAC_이관_가이드.md
```

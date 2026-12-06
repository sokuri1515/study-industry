# 산업 공부 노트 — Claude 작업 규칙

지식의 원천은 **사용자 Mac의 Obsidian 볼트**(`~/Documents/Obsidian Vault`, PARA 구조)다. `npm run build`가 볼트의 산업공부 노트를 인터랙티브 웹 스터디북(`dist/`)으로 변환한다.

- **Mac에서 작업할 때**: 실제 볼트에 직접 쓴다. 빌드는 `./scripts/build-from-vault.sh` (CONTENT_DIR=볼트).
- **클라우드에서 작업할 때**: 볼트에 접근할 수 없으므로 이 저장소의 `vault/`(실제 볼트와 **같은 폴더 구조**의 작업 공간)에 쓰고, 나중에 `scripts/migrate-to-mac.sh`로 옮긴다. → `MAC_이관_가이드.md`
- 사용자의 전역 스킬 `knowledge-capture`(00_Inbox 형식)와 `para-knowledge-manager`(PARA·frontmatter 스키마)의 규칙과 일치시킨다.

## 절대 규칙
- 지식은 **반드시 마크다운 노트**로 남긴다. HTML/JS에 내용을 하드코딩하지 않는다.
- 사용자가 쓴 노트는 지우거나 갈아엎지 않는다. 보강은 섹션 추가 방식으로, `updated` 갱신.
- 사실·수치에는 출처를 단다(원문 요약 노트를 `00_Inbox`에 만들고 챕터 `sources:`로 연결). 불확실하면 `> [!warning] 확인 필요`.
- 가상·근사 데이터로 차트를 그릴 땐 제목·`source`에 "가상 예시"/"근사치"를 명시한다.
- 원문 요약 노트의 `## 내 생각`은 비워둔다(사용자 몫).
- 작업 후 `npm run check` (오류 0) → `npm run build` 통과 확인 후 커밋.

## 폴더 구조 (볼트 기준 경로)
| 경로 | 용도 | 웹에서 |
|---|---|---|
| `00_Inbox/YYYY-MM-DD_<슬러그>.md` | 리서치 원문 요약 (knowledge-capture v2, 보통 B등급) | 챕터가 링크하면 "자료"로 표시 |
| `03. RESOURCE/투자/산업공부/<산업>/` | 산업별 "책": `<산업>.md`(표지, type: book) + `01 ….md` 챕터 | 책 / 챕터 |
| `03. RESOURCE/투자/산업공부/용어/` | 용어 하나당 노트 하나. `summary` = 마우스오버 미리보기 | 용어집 + 팝오버 |
| `03. RESOURCE/투자/산업공부/기업/` | 기업 노트 | 기업 |
| `03. RESOURCE/투자/산업공부/_templates/` | 템플릿 (빌드 제외) | — |

웹 빌드는 노트를 **폴더가 아니라 frontmatter `type`** 으로 구분한다(`book/chapter/term/company/source`). 챕터는 `industry` 값으로 책에 묶인다. 공개 범위는 `site.config.json`의 `include` + 그 노트들이 링크한 노트.

챕터 파일명은 볼트 전체에서 유일해야 한다(Obsidian 위키링크가 파일명으로 해석됨). 예: `04 반도체 투자 체크리스트.md`.

## 새 산업 리서치 요청을 받으면
1. `03. RESOURCE/투자/산업공부/<산업>/<산업>.md` 표지 생성 (`_templates/산업-책.md` 형식, `icon`·`color`·`order` 지정).
2. 챕터 4~6개 권장 흐름: **산업 지도(밸류체인) → 수요/공급/가격 동인 → 핵심 이슈/기술 → 주요 기업 → 투자 체크리스트**.
3. 챕터마다 최소 1개의 인터랙티브 블록(quiz 필수, 가능하면 chart/calc/timeline/compare/cards)과 핵심 콜아웃(`[!key]`, `[!invest]`, `[!risk]`).
4. 처음 등장하는 전문용어는 `[[용어]]`로 링크하고, 없으면 `산업공부/용어/`에 노트 생성(`summary`, `aliases` 필수).
5. 언급한 기업은 `[[기업]]` 링크 + `산업공부/기업/` 노트(이미 있으면 섹션 추가로 보강).
6. 원천 자료 요약은 `00_Inbox/YYYY-MM-DD_<슬러그>.md`(knowledge-capture 형식)로 저장하고 챕터 `sources:`에 `[[위키링크]]`로 연결.
7. (Mac) 기존 볼트(`01. PROJECT`~`03. RESOURCE`, `10_LIT`, `20_Periodic`)를 먼저 `grep`으로 찾아 활용·링크한다.

## Frontmatter 스키마
볼트 표준(para-knowledge-manager) 필드 + 웹 스터디북 필드.
```yaml
title: 제목
type: book | chapter | term | company | source   # 웹 분류
document_type: guide | reference | article       # 볼트 표준
category: 투자
subcategory: 산업공부
industry: 통신네트워크      # 챕터를 책에 묶는 키
order: 1                    # 책/챕터 정렬
status: seed | growing | evergreen
summary: 한 줄 요약(팝오버·목차 카드)
tags: [통신, 네트워크, ...]  # 3개 이상
aliases: [동의어]
sources: ["[[2026-12-06_리포트-요약]]"]
date_created: 2026-12-06
updated: 2026-12-06         # 수정할 때마다 갱신
publish: false              # 웹에서 숨기기
```

## 인터랙티브 블록 문법
`산업공부/_templates/인터랙티브-블록-예시.md` 참고. 코드펜스 언어: `quiz`, `chart`, `calc`, `cards`, `timeline`, `compare`, `mermaid`.
본문 문자열(q, explain, front, back, title, body, note, label, options, rows, columns)에 `[[링크]]`·`**굵게**` 사용 가능.
YAML에서 `:`·`[`·`#`이 들어간 문자열은 따옴표로 감싼다.

콜아웃: `note, tip, key, invest, risk, data, question, warning, example, abstract, danger, quote`. `-`를 붙이면 접힘.

## 빌드 / 미리보기
```
npm install
npm run check                          # 저장소 vault/ 검증
npm run dev                            # 저장소 vault/ 빌드 + http://localhost:4321
./scripts/build-from-vault.sh --serve  # (Mac) 실제 볼트로 빌드
```

## Git
- 클라우드 세션은 작업 브랜치에 push한다. Mac 이관은 `main` 기준이므로 사용자에게 병합 여부를 확인한다.

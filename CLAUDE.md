# 산업 공부 노트 — Claude 작업 규칙

이 저장소는 **Obsidian 볼트(`vault/`)가 유일한 원천(source of truth)** 이고, `npm run build`가 이를 인터랙티브 웹 스터디북(`dist/`)으로 변환한다.
사용자의 Mac에서는 `vault/`가 Obsidian 볼트 안에 심볼릭 링크로 연결되어 있고 `scripts/mac-sync.sh`가 10분마다 `main`과 동기화한다.

## 절대 규칙
- 지식은 **반드시 `vault/` 안의 마크다운 노트**로 남긴다. HTML/JS에 내용을 하드코딩하지 않는다.
- 사용자가 Obsidian에서 쓴 노트는 함부로 지우거나 갈아엎지 않는다. 수정 시 기존 문장을 존중하고 추가·보강 위주로.
- 사실·수치에는 출처를 단다(frontmatter `sources:` 또는 본문 각주 `[^1]`). 불확실하면 `> [!warning] 확인 필요`로 표시.
- 가상 데이터로 차트를 그릴 땐 제목·`source`에 "가상 예시"를 명시한다.
- 작업 후 `npm run check` (오류 0) → `npm run build` 통과 확인 후 커밋.

## 폴더 구조 (vault/)
| 폴더 | 용도 | 웹에서 |
|---|---|---|
| `00_Inbox/` | 리서치 원문 요약, 기사·리포트·영상 정리 (정리 전) | 홈의 Inbox 섹션 |
| `01_산업/<산업명>/` | 산업별 "책". `<산업명>.md`(표지) + `01 ….md` 챕터들 | 책 / 챕터 |
| `02_용어/` | 용어 하나당 노트 하나. `summary`가 마우스오버 미리보기 | 용어집 + 팝오버 |
| `03_기업/` | 기업 노트 | 기업 |
| `99_Templates/` | Obsidian 템플릿 (빌드 제외) | — |
| `_attachments/` | 이미지·PDF | `![[file.png]]` |

## 새 산업 리서치 요청을 받으면
1. `01_산업/<산업>/<산업>.md` 표지 생성 (`99_Templates/산업-책.md` 형식, `icon`·`color`·`order` 지정).
2. 챕터 4~6개 권장 흐름: **산업 지도(밸류체인) → 수요/공급/가격 동인 → 핵심 이슈/기술 → 주요 기업 → 투자 체크리스트**.
3. 챕터마다 최소 1개의 인터랙티브 블록(quiz 필수, 가능하면 chart/calc/timeline/compare/cards)과 핵심 콜아웃(`[!key]`, `[!invest]`, `[!risk]`).
4. 처음 등장하는 전문용어는 `[[용어]]`로 링크하고, 없으면 `02_용어/`에 노트 생성(`summary`, `aliases` 필수).
5. 언급한 기업은 `[[기업]]` 링크 + `03_기업/` 노트(이미 있으면 보강).
6. 원천 자료 요약은 `00_Inbox/YYYY-MM-DD 제목.md`로 저장하고 챕터 `sources:`에 `[[위키링크]]`로 연결.
7. 사용자가 이미 쌓아둔 노트(00_Inbox 등)를 먼저 `grep`으로 찾아 활용·링크한다.

## Frontmatter 스키마
```yaml
title: 제목
type: book | chapter | term | company | source
industry: 반도체
order: 1                 # 책/챕터 정렬
status: seed | growing | evergreen
summary: 한 줄 요약(팝오버·목차 카드에 표시)
tags: [반도체, 메모리]
aliases: [동의어]
sources: ["[[2026-12-05 리포트 요약]]", "https://..."]
created: 2026-12-05
updated: 2026-12-05     # 수정할 때마다 갱신
publish: false           # 웹에서 숨기기
```

## 인터랙티브 블록 문법
`vault/99_Templates/인터랙티브-블록-예시.md` 참고. 코드펜스 언어: `quiz`, `chart`, `calc`, `cards`, `timeline`, `compare`, `mermaid`.
본문 문자열(q, explain, front, back, title, body, note, label, options, rows, columns)에 `[[링크]]`·`**굵게**` 사용 가능.
YAML에서 `:`·`[`·`#`이 들어간 문자열은 따옴표로 감싼다.

콜아웃: `note, tip, key, invest, risk, data, question, warning, example, abstract, danger, quote`. `-`를 붙이면 접힘.

## 빌드 / 미리보기
```
npm install
npm run check   # 링크·YAML 검증
npm run dev     # 빌드 + http://localhost:4321
```

## Git
- 사용자의 Mac 동기화는 `main` 브랜치 기준. 클라우드 세션 브랜치에서 작업했다면 사용자에게 main 병합 여부를 확인한다.

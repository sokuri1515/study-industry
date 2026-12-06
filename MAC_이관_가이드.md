# Mac 이관 가이드

클라우드에서 만든 산업 공부 노트를 Mac의 Obsidian 볼트(`~/Documents/Obsidian Vault`)로 옮기는 절차.

이 저장소의 `vault/` 폴더는 **실제 볼트와 같은 구조**로 만들어져 있다. 그래서 이관은 "겹쳐 복사"만 하면 된다.

```
vault/
├── 00_Inbox/                         ← 리서치 원문 요약 (knowledge-capture v2 형식, B등급)
│   └── 2026-12-06_….md
└── 03. RESOURCE/투자/산업공부/
    ├── 반도체/                        ← 책 (표지 + 챕터)
    ├── 통신네트워크/
    ├── 용어/                          ← 용어 노트 (웹에서 마우스오버 미리보기)
    ├── 기업/
    └── _templates/                    ← 산업 책·챕터·용어·기업 템플릿 (웹 빌드 제외)
```

## 1. 복사 (1회)

```bash
git clone https://github.com/sokuri1515/study-industry.git ~/dev/study-industry
cd ~/dev/study-industry
git checkout main              # 클라우드 작업 브랜치가 main에 병합된 뒤

./scripts/migrate-to-mac.sh            # 미리보기: 무엇이 복사될지 확인
./scripts/migrate-to-mac.sh --apply    # 실제 복사 (볼트에 이미 있는 파일은 덮어쓰지 않음)
```

볼트 경로가 다르면 앞에 `OBSIDIAN_VAULT="/경로"`를 붙인다.

## 2. 이관 후 Mac의 Claude에게 요청

Mac에서 Claude(데스크톱 앱 또는 `claude`)를 열고 아래를 그대로 요청한다:

> `03. RESOURCE/투자/산업공부`와 `00_Inbox/2026-12-06_*` 노트를 방금 볼트로 옮겼어.
> para-knowledge-manager 규칙대로
> 1) `knowledge/index.md`와 `knowledge/log.md`에 반영하고,
> 2) 기존 볼트에서 관련 노트(메모리 사이클, 통신, 반도체 등)를 찾아 양방향 링크 후보를 보여줘.
> 3) `00_Inbox`의 리서치 노트를 어디로 분류할지 제안해줘. 옮기더라도 챕터의 `sources` 링크가 깨지지 않게 해줘.

## 3. 이후 작업 방식 (Mac)

- **노트 쓰기**: 평소처럼 Obsidian에서. 새 산업은 `_templates/산업-책.md`로 시작
- **Claude로 리서치**: `~/dev/study-industry`에서 Claude를 열고 "2차전지 산업 책 만들어줘" — `CLAUDE.md` 규칙대로 실제 볼트에 직접 쓴다
- **웹 스터디북 보기**:
  ```bash
  ./scripts/build-from-vault.sh --serve   # http://localhost:4321
  ```
  `site.config.json`의 `include`(기본 `03. RESOURCE/투자/산업공부`) 아래 노트와 그 노트가 링크한 노트(출처 등)만 웹에 나온다. 볼트의 나머지 개인 노트는 포함되지 않는다.
- **공개 배포(선택)**: `dist/` 폴더를 Cloudflare Pages / Netlify에 올리면 된다. 볼트 원본은 GitHub에 올리지 않아도 된다.

## 이 저장소의 vault/ 는 이관 후 어떻게?

이관이 끝나면 Mac 볼트가 유일한 원천이 된다. 저장소의 `vault/`는 **클라우드에서 작업할 때의 임시 작업 공간**으로만 쓰고, 다시 클라우드에서 만든 노트가 생기면 같은 방식(`migrate-to-mac.sh`)으로 옮긴다.

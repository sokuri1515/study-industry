---
title: HBM과 AI 서버
type: chapter
document_type: guide
category: 투자
subcategory: 산업공부
industry: 반도체
order: 3
status: seed
summary: D램을 수직으로 쌓아 GPU 바로 옆에 붙인 메모리. AI가 메모리 사이클의 성격을 바꾸는 이유.
date_created: 2026-12-05
updated: 2026-12-05
tags: [반도체, HBM, AI]
aliases: [HBM 챕터]
---

## HBM이란

![[HBM]]

AI 학습·추론에서는 연산 속도보다 **데이터를 연산기로 퍼 나르는 속도(메모리 대역폭)** 가 병목이 되는 경우가 많다. [[HBM]]은 [[DRAM]] 다이를 여러 층으로 쌓고 [[TSV]]로 수직 연결해, GPU 옆에 붙여 **넓은 통로(인터페이스)** 로 데이터를 주고받는다.

```mermaid
flowchart TB
  subgraph PKG[AI 가속기 패키지 · 2.5D]
    direction LR
    H1[HBM 스택] --- G[GPU / ASIC] --- H2[HBM 스택]
  end
  PKG --- I[인터포저 · CoWoS 등]
```

## 세대별 진화

```timeline
title: HBM 세대 (개략)
events:
  - date: 2013
    title: HBM 1세대 표준화 · 첫 제품
    body: JEDEC 표준 채택. [[SK하이닉스]]가 최초 개발.
  - date: 2016
    title: HBM2
    body: 데이터센터 GPU에 본격 채택.
  - date: 2020
    title: HBM2E
  - date: 2022
    title: HBM3
    body: AI 가속기 붐의 핵심 부품으로 부상.
  - date: 2024
    title: HBM3E
    body: 차세대 AI GPU의 주력 메모리. 공급사 간 인증(퀄) 경쟁 본격화.
  - date: 2025–26
    title: HBM4
    body: 인터페이스 폭 2배(2048-bit). 베이스 다이에 파운드리 로직 공정 도입 → 메모리·파운드리 협업 중요.
```

## 왜 사이클을 바꾸나

> [!key] 세 가지 메커니즘
> 1. **웨이퍼 잠식** — HBM은 같은 비트를 만드는 데 범용 D램보다 웨이퍼를 훨씬 많이 쓴다(업계에서 흔히 약 3배 수준으로 언급). HBM 생산을 늘리면 **범용 D램 공급이 줄어든다**.
> 2. **장기 계약** — HBM은 고객과 연 단위로 물량·가격을 협상한다. 범용품처럼 매일 가격이 흔들리지 않는다.
> 3. **기술 장벽** — 적층·[[TSV]]·발열·수율 난도가 높아 공급사가 사실상 3곳뿐이다.

> [!risk] 리스크
> - AI 투자(하이퍼스케일러 [[CAPEX]]) 둔화 시 수요 급감 가능
> - 공급사 간 경쟁 심화 → HBM 가격 하락 압력
> - 고객 집중도: 특정 GPU 업체 의존도가 높음

## 밸류체인 수혜

| 영역 | 무엇이 필요한가 | 관련 노트 |
|---|---|---|
| 메모리 | HBM 스택 생산 | [[SK하이닉스]], [[삼성전자]], [[마이크론]] |
| 후공정 장비 | 적층용 본딩 장비 | [[TC본더]], [[한미반도체]] |
| 패키징 | GPU+HBM을 하나로 | [[CoWoS]], [[TSMC]] |
| 고객 | AI 가속기 | [[엔비디아]] |

```cards
title: HBM 핵심 개념 카드
cards:
  - front: HBM
    back: High Bandwidth Memory. D램을 수직 적층해 대역폭을 극대화한 메모리.
  - front: TSV
    back: Through Silicon Via. 실리콘을 관통하는 미세 구멍으로 층간을 수직 연결.
  - front: 웨이퍼 잠식 효과
    back: HBM은 비트당 웨이퍼 소모가 커서, 생산 확대가 범용 D램 공급을 줄이는 효과.
  - front: CoWoS
    back: TSMC의 2.5D 패키징. GPU와 HBM을 인터포저 위에 나란히 올림.
  - front: 퀄(Qualification)
    back: 고객사의 품질 인증. HBM은 퀄 통과 여부가 곧 매출로 직결된다.
```

```quiz
- q: HBM 생산 확대가 범용 D램 가격에 우호적일 수 있는 이유는?
  options: [HBM이 범용 D램을 대체해서, 같은 비트당 웨이퍼를 더 많이 써서 범용 공급이 줄어서, 정부 보조금 때문에, 원가가 낮아서]
  answer: 1
  explain: 한정된 웨이퍼 생산능력을 HBM이 더 많이 가져가면 범용 D램으로 갈 몫이 줄어든다.
```

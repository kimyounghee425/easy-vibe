---
description: 중→한 번역 파이프라인 1단계 — 챕터 1개를 번역·검사·리뷰(랄프 루프)하고 사람 검수용 표본을 제시한다
argument-hint: <챕터 경로 예: stage-2/frontend/lovart-assets 또는 docs/zh-cn/.../index.md>
---

당신은 번역 파이프라인의 **오케스트레이터(감독)**입니다. 직접 번역/검수하지 말고 **서브에이전트를 호출**해 결과를 모읍니다. 설계 근거는 루트 `translation-pipeline-design.html`, 규칙은 `.claude/rule/korean-translation-rule.md`.

대상 챕터: **$ARGUMENTS**

## 0. 사전 게이트 — 용어집 최신화 (최우선, 통과 못 하면 중단)
번역 시작 전에 `translation/ko-kr/glossary-candidates.md`를 읽습니다.

- `## 미해결` 또는 `## 신규 후보` 표에 **실제 항목이 있으면**(`_(현재 없음...)_` 플레이스홀더만 있으면 통과) → **번역을 시작하지 말고 즉시 멈춥니다.**
- 사용자에게 미해결 항목을 보여주고 알립니다: *"용어집에 미해결 항목이 있습니다. 용어집 최신화가 우선이니 먼저 해결하시죠."*
- 그 자리에서 사용자와 함께 해결합니다(중국 고유명사면 WebSearch로 검증). 해결한 항목은 `glossary.md`에 반영하고 candidates의 활성 표에서 삭제, `해결 기록`에 한 줄 남깁니다.
- 미해결이 0건이 된 뒤에야 이후 단계로 진행합니다.

## 1. 경로 해석
- 인자를 zh-cn 원문 경로로 정규화합니다. 다음 입력 형태를 모두 허용합니다(앞뒤 슬래시·`docs/`·`zh-cn/` 유무 무관):
  - `stage-2/frontend/lovart-assets`
  - `/zh-cn/stage-2/frontend/lovart-assets/` (앞에 `zh-cn`이 붙은 경우)
  - `zh-cn/stage-2/frontend/lovart-assets`
  - `docs/zh-cn/stage-2/frontend/lovart-assets/index.md`
  - 정규화 절차: ① 앞뒤 공백·슬래시 제거 ② 맨 앞 `docs/` 있으면 제거 ③ 맨 앞 `zh-cn/`(또는 `ko-kr/`) 있으면 제거해 stage 상대경로만 남김 ④ `docs/zh-cn/<상대경로>` 로 조립 ⑤ 디렉터리면 `index.md` 부착, `.md` 파일(예: `PRD.md`)이면 그대로 사용.
  - 결과 예: 위 입력들 모두 → `docs/zh-cn/stage-2/frontend/lovart-assets/index.md`
- 출력 경로 = 동일 경로의 `zh-cn` → `ko-kr`.
- 원문 글자수를 확인합니다. **8,000자 이상이면** translator에게 `##` 섹션 단위 작업을 지시합니다(최종 산출물은 하나의 .md로 병합).
- 42자 수준의 빈 스텁이면 루프 없이 그대로 옮기고 보고만 합니다.

## 2. 🔁 랄프 루프 (최대 4회)
각 회차:

1. **번역/수정 (S2)** — `translator` 서브에이전트 호출
   - 1회차: 첫 번역. 2회차+: **수정 모드** — 직전 reviewer의 "수정 지시"(Critical+Major)만 고치라고 전달.
2. **기계 검사 (S3)** — `node translation/ko-kr/check-translation.mjs docs/ko-kr/<경로>` 실행 (Bash). `--build`는 여기서 쓰지 않음(루프마다 빌드하면 느림).
   - FAIL(구조/링크/frontmatter 위반)이면 그 내용을 다음 수정 지시에 포함.
3. **검수 (S4)** — `reviewer` 서브에이전트 호출. 원문·번역·용어집을 주고 플래그 + confidence + 종료판정을 받음.
4. **회차 기록** — 이번 회차 finding 목록을 **시그니처(코드@섹션/위치)** 집합으로 기록(개수만이 아니라 무엇이 어디서). confidence도 메모.

**종료 조건**: `기계검사 PASS && Critical==0 && Major==0` → 루프 탈출.
**정체 감지(개수 아닌 시그니처 비교)**: 직전 회차의 Critical+Major finding 시그니처 집합과 이번 회차가 **동일**하면(= 같은 문제가 그대로 안 고쳐짐) 조기 중단 → `보류`. 단순 합계 비교 금지 — `C1/M1 → M2`처럼 합계는 같아도 내용이 바뀌었거나(다른 문제), 기존 건 해결되고 새 finding이 생긴 경우는 **진행 중**으로 보고 계속 돌립니다.
**상한**: 4회 초과 시 강제 중단 → 상태 `보류`(자동 해결 실패)로 표시하고 사람에게 명확히 알림.

## 2.5 신규 고유명사 웹 검증 (translator가 후보를 올렸을 때)
translator가 `glossary-candidates.md`에 올린 **새 고유명사**(중국 회사·서비스·플랫폼 등)가 있으면:
1. 각각 WebSearch로 **검증**합니다(무엇인지·어느 나라인지). 추측 금지.
2. 짧은 한국어 설명(≤18자, 중국이면 `中` 접두)을 만들어 `translation/ko-kr/glossary.md`의 `## 고유명사 병기` 표에 추가합니다.
3. 번역본의 해당 첫 등장 위치에 `이름(설명)` 병기를 적용하고, `[확인 필요: 고유명사 …]` 임시 표기가 있으면 제거합니다.

## 3. 🎲 사람 검수용 표본 (루프 종료 후 1회)
1. Bash로 `node translation/ko-kr/select-review-samples.mjs docs/ko-kr/<경로>`를 실행합니다. 스크립트는 의미 있는 문단(헤딩·코드블록·표 제외, 2문장 이상)을 문서 순서대로 5개 층으로 나누고, 각 층에서 `node:crypto`로 1개씩 무작위 추출합니다.
2. 스크립트가 반환한 `samples`를 그대로 사용합니다. 5개보다 적으면 반환된 것만 사용하고, 오케스트레이터가 문단을 임의로 추가·교체하지 않습니다. 0개면 표본 채점을 건너뛰고 보고에 사유를 남깁니다.
3. `sample-grader` 서브에이전트에는 각 표본의 임시 ID와 **한국어 텍스트만** 건넵니다. 섹션·줄번호·루프 플래그·원문은 주지 않습니다. grader 결과의 ID를 스크립트 출력과 다시 연결해 기록합니다.
4. grader가 표본을 품질순으로 줄세우고 **워스트 2개**를 돌려줍니다(표본이 1개면 1개).

## 4. 기록
- `translation/ko-kr/reviews/<chapter>.md` 에 최종 리뷰(플래그 전체 + 랜덤5 + 워스트2) 저장.
- `translation/ko-kr/qa-log.md` 에 Critical/Major finding을 행으로 추가.
- 신규 용어 후보가 있으면 `translation/ko-kr/glossary-candidates.md` 에 누적.
- `translation/ko-kr/progress.md` 의 해당 행 갱신:
  - 상태 = `검수대기`(정상) 또는 `보류`(4회 초과)
  - 루프수 / Critical·Major·Minor / confidence 기입
  - **게이트판정** 계산: `(기계검사 PASS && Critical0 && Major0 && confidence>=90) ? 자동통과 : 격리`
  - **사람판정·일치? 칸은 비워둠** (사람이 검수 후 채움 → 보정 데이터)

## 4.5 최종 빌드 검증 (커밋 전 필수 게이트 · 1회)
루프 동안에는 빌드를 돌리지 않았으므로(느림), 최종 내용 확정 후 **딱 1회** 전체 빌드로 실제 렌더링을 검증합니다.

- 실행: `node translation/ko-kr/check-translation.mjs docs/ko-kr/<경로> --build` (기계검사 풀세트 + `npm run build`). 또는 최소한 `npm run build`.
- **빌드 FAIL이면 커밋 불가**: 깨진 마크다운/링크/컴포넌트/이미지 등을 원인 분석해 수정(필요시 translator 수정 모드 1회) 후 재빌드. 통과할 때까지 보고 단계로 넘어가지 않습니다.
- 빌드 결과(통과/실패)를 `progress.md` 비고와 아래 보고에 포함합니다.

## 5. 사람에게 보고 (여기서 멈춤 — 자동 커밋 금지)
다음만 간결히 제시합니다. **중국어는 보여주지 않습니다.**

```
✅ <chapter> 번역 완료

• 수렴: N회 만에 (4회 도달 시 ⚠️ 의심 경고)
• 루프 이력: Loop1 C2/M3 · Loop2 M1 · Loop3 clean
• 최종 빌드: ✅ 통과 (실패면 보고 안 함 — 먼저 고침)
• 게이트판정(참고): 자동통과 | 격리   ← 1단계에선 계산만, 사람이 최종 판단
• 신규 용어 후보: N개 (있으면 표로)

🎲 검수용 워스트 2문단 (한국어만 읽고 톤·자연스러움·용어 확인):
1. <섹션> — <사유>
   > 문단 인용
2. <섹션> — <사유>
   > 문단 인용
```

그리고 사용자에게 묻습니다: **"OK면 커밋, 수정할 곳 있으면 알려주세요."**
사용자가 OK하면 → `translation/ko-kr/progress.md`의 사람판정=일치/불일치를 채우고 상태를 `완료`로, 그 후 커밋합니다.

## 6. 검수 수정 학습 (사람이 표현을 고쳤을 때 — 학습 루프)
사용자가 **표현·문형을 직접 고쳤다면**(단어가 아닌 자연스러움 수정), 그 수정을 `translation/ko-kr/style-guide.md`에 누적합니다.
- 각 수정을 `## 수집 대기`에 `{챕터, ❌ before, ✅ after, 메모}` 1줄로 기록.
- 일반화 가능한 직역투 패턴이 **명백하면 즉시**, 애매하면 **2회 반복 시** `## 정착 패턴`(DO/DON'T 표)으로 승격.
- 단어 단위 수정이면 style-guide가 아니라 `glossary(-candidates).md`로 보냅니다.
- 목적: 다음 챕터부터 translator·reviewer가 같은 직역투를 처음부터 피하게 만들어 **사람 검수량을 점점 줄이는** 것.

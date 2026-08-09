# 번역 진행 상태 (Progress)

> 챕터별 상태 + **자동 게이트 보정 데이터**. `게이트판정`(기계가 계산한 자동통과 여부)과 `사람판정`(실제 검수 결과)이
> 반복 일치하면 → 2단계(워크플로우 자동 게이트) 전환 신호. **일치 횟수를 보고 감이 아니라 데이터로 전환을 결정합니다.**

## 게이트 판정 규칙 (참고)
`자동통과 = (Critical 0) && (Major 0) && (전체 confidence ≥ 90) && (기계검사 통과)`
1단계에서는 계산만 하고 사람이 모두 검수합니다.

## 상태 범례
`대기` · `번역중` · `리뷰중` · `검수대기`(사람) · `완료`(커밋) · `보류`(자동해결 실패)

## stage-2 frontend
| 챕터 | 상태 | 루프수 | Critical/Major/Minor | confidence | 게이트판정 | 사람판정 | 일치? | 비고 |
|------|------|--------|----------------------|-----------|-----------|---------|-------|------|
| frontend/lovart-assets | 검수대기 | 2 | 0/0/2 | 90 | 자동통과 | - | - | 정책C 재번역(코드 안 자연어까지). T1(文生图→text-to-image)·A4 수정. 빌드 통과. 신규 고유명사 Doubao 웹검증·편입. 후보 裂变场景 대기 |
| frontend/figma-mastergo | 대기 | - | - | - | - | - | - | |
| frontend/ui-design | 대기 | - | - | - | - | - | - | 42자 스텁(거의 빈 파일) |
| frontend/multi-product-ui | 대기 | - | - | - | - | - | - | |
| frontend/llm-skills-beautiful | 대기 | - | - | - | - | - | - | |
| frontend/hogwarts-portraits | 대기 | - | - | - | - | - | - | |
| frontend/design-to-code | 대기 | - | - | - | - | - | - | |
| frontend/modern-component-library | 대기 | - | - | - | - | - | - | |

## stage-2 backend
| 챕터 | 상태 | 루프수 | Critical/Major/Minor | confidence | 게이트판정 | 사람판정 | 일치? | 비고 |
|------|------|--------|----------------------|-----------|-----------|---------|-------|------|
| backend/git-workflow | 대기 | - | - | - | - | - | - | |
| backend/database-supabase | 대기 | - | - | - | - | - | - | 77,887자(대형 — 섹션 분할 필수) |
| backend/ai-interface-code | 대기 | - | - | - | - | - | - | |
| backend/zeabur-deployment | 대기 | - | - | - | - | - | - | |
| backend/modern-cli | 대기 | - | - | - | - | - | - | 26,389자(대형) |
| backend/stripe-payment | 대기 | - | - | - | - | - | - | 18,186자 |

## stage-2 ai-capabilities
| 챕터 | 상태 | 루프수 | Critical/Major/Minor | confidence | 게이트판정 | 사람판정 | 일치? | 비고 |
|------|------|--------|----------------------|-----------|-----------|---------|-------|------|
| ai-capabilities/dify-knowledge-base | 대기 | - | - | - | - | - | - | 37,738자(대형) |

## stage-2 assignments (각 index.md + PRD.md)
| 챕터 | 상태 | 루프수 | Critical/Major/Minor | confidence | 게이트판정 | 사람판정 | 일치? | 비고 |
|------|------|--------|----------------------|-----------|-----------|---------|-------|------|
| assignments/copywriting-platform-supabase | 대기 | - | - | - | - | - | - | |
| assignments/exam-management-express | 대기 | - | - | - | - | - | - | |
| assignments/modern-landing-page | 대기 | - | - | - | - | - | - | PRD 12,717자 |
| assignments/custom-dify-agent-platform | 대기 | - | - | - | - | - | - | |
| assignments/travel-planning-agent-platform | 대기 | - | - | - | - | - | - | |
| assignments/movie-recommendation-springboot | 대기 | - | - | - | - | - | - | |
| assignments/simple-grocery-microservices | 대기 | - | - | - | - | - | - | |
| assignments/traffic-data-visualization-go | 대기 | - | - | - | - | - | - | |

## 전환 판단 메모
- 누적 일치율: _(N/M 챕터)_
- 2단계 전환 권장 기준: 연속 5~10챕터 게이트판정==사람판정 일치

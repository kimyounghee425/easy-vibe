#!/usr/bin/env node
/**
 * check-translation.mjs — Machine-based translation check (S3, gate 0)
 *
 * Automatically checks only "countable" things, with no human or AI involved.
 * Meaning and nuance are handled by the reviewer agent, so they are not checked here.
 *
 * Usage:
 *   node translation/check-translation.mjs docs/ko-kr/stage-2/frontend/lovart-assets/index.md
 *   node translation/check-translation.mjs docs/ko-kr/.../index.md --build
 *
 * Argument: path to the translation (ko-kr). The source (zh-cn) path is derived by replacing /ko-kr/ → /zh-cn/.
 * --build : Run `npm run build` once at the end (slow). Recommended only at the end, not on every loop iteration.
 *
 * Exit codes: 0 = PASS, 1 = FAIL (hard violations such as structure/link/frontmatter mismatches)
 * WARN (suspected leftover Chinese / forbidden words) is reported but does not change the exit code (possible false positives → confirm with reviewer/human).
 */

import { readFileSync, existsSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, relative } from 'node:path'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url)) // translation/ko-kr
const ROOT = resolve(SCRIPT_DIR, '../..') // repo root (translation/ko-kr → translation → root)

const args = process.argv.slice(2)
const doBuild = args.includes('--build')
const koArg = args.find((a) => !a.startsWith('--'))

if (!koArg) {
  console.error('사용법: node translation/check-translation.mjs <ko-kr 경로> [--build]')
  process.exit(2)
}

const koPath = resolve(ROOT, koArg)
const zhPath = koPath.replace(/[/\\]ko-kr[/\\]/, '/zh-cn/')

if (!existsSync(koPath)) {
  console.error(`❌ 번역본 없음: ${relative(ROOT, koPath)}`)
  process.exit(2)
}
if (!existsSync(zhPath)) {
  console.error(`❌ 원문 없음: ${relative(ROOT, zhPath)}`)
  process.exit(2)
}

const ko = readFileSync(koPath, 'utf8')
const zh = readFileSync(zhPath, 'utf8')

// ---------- 유틸 ----------
const lines = (s) => s.split(/\r?\n/)

/** 코드펜스 상태를 추적하며 라인별로 콜백. inCode 여부 전달 */
function eachLine(src, cb) {
  let inFence = false
  lines(src).forEach((line, i) => {
    if (/^\s*```/.test(line)) {
      cb(line, i + 1, inFence, true) // 펜스 라인 자체
      inFence = !inFence
      return
    }
    cb(line, i + 1, inFence, false)
  })
}

function countMatches(src, re) {
  const m = src.match(re)
  return m ? m.length : 0
}

/** 구조 요소 개수 (코드블록 내부는 제외) */
function structure(src) {
  let headings = 0,
    bullets = 0,
    ordered = 0,
    tableRows = 0,
    fences = 0
  eachLine(src, (line, _n, inFence, isFenceLine) => {
    if (isFenceLine) {
      fences++
      return
    }
    if (inFence) return
    if (/^#{1,6}\s/.test(line)) headings++
    else if (/^\s*[-*+]\s+/.test(line)) bullets++
    else if (/^\s*\d+\.\s+/.test(line)) ordered++
    if (/^\s*\|.*\|\s*$/.test(line)) tableRows++
  })
  // 이미지/링크는 펜스 밖 인라인이라 전체 텍스트에서 추출
  const noFence = src.replace(/```[\s\S]*?```/g, '')
  const images = countMatches(noFence, /!\[[^\]]*\]\([^)]*\)/g)
  const links = countMatches(noFence, /(?<!\!)\[[^\]]*\]\([^)]*\)/g)
  return { headings, bullets, ordered, tableRows, fences, images, links }
}

/** frontmatter 키 집합 */
function frontmatterKeys(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---/)
  if (!m) return null
  const keys = []
  for (const line of lines(m[1])) {
    const km = line.match(/^([A-Za-z_][\w-]*):/)
    if (km) keys.push(km[1])
  }
  return keys.sort()
}

/** 중국어(한자) 잔존 — 라인별, 코드/텍스트 구분 */
function cjkHits(src) {
  const re = /[一-鿿㐀-䶿]/
  const hits = []
  eachLine(src, (line, n, inFence, isFenceLine) => {
    if (isFenceLine) return
    if (re.test(line)) hits.push({ n, inFence, text: line.trim().slice(0, 80) })
  })
  return hits
}

/** 금지어 파싱: glossary.md 의 4번째 컬럼 */
function loadForbidden() {
  const gPath = resolve(SCRIPT_DIR, 'glossary.md')
  if (!existsSync(gPath)) return []
  const terms = new Set()
  for (const line of lines(readFileSync(gPath, 'utf8'))) {
    const cols = line.split('|').map((c) => c.trim())
    // | 中文 | 한국어 | 영어유지 | 금지어 |  → cols: ['', 中文, 한국어, 영어유지, 금지어, '']
    if (cols.length < 6) continue
    const forbidden = cols[4]
    if (!forbidden || forbidden === '-' || forbidden === '금지어') continue
    for (let t of forbidden.split(/[,，]/)) {
      t = t.replace(/\([^)]*\)/g, '').trim() // 괄호 주석 제거
      if (t.length >= 2 && !/[A-Za-z]/.test(t[0] + t[1])) terms.add(t) // 한글 위주 토큰만
      else if (t.length >= 3) terms.add(t)
    }
  }
  return [...terms]
}

// ---------- 검사 실행 ----------
const report = []
let fail = false
const pass = (t) => report.push(`  ✅ ${t}`)
const bad = (t) => {
  report.push(`  ❌ ${t}`)
  fail = true
}
const warn = (t) => report.push(`  ⚠️  ${t}`)

console.log(`\n검사 대상: ${relative(ROOT, koPath)}`)
console.log(`원문 대조: ${relative(ROOT, zhPath)}\n`)

// 1. 구조 패리티
report.push('1. 구조 패리티 (원문 vs 번역)')
const sz = structure(zh)
const sk = structure(ko)
const dims = [
  ['헤딩', 'headings'],
  ['불릿 목록', 'bullets'],
  ['번호 목록', 'ordered'],
  ['표 행', 'tableRows'],
  ['코드펜스', 'fences'],
  ['이미지', 'images'],
  ['링크', 'links']
]
for (const [label, key] of dims) {
  if (sz[key] === sk[key]) pass(`${label}: ${sk[key]}개 일치`)
  else bad(`${label} 불일치 — 원문 ${sz[key]} vs 번역 ${sk[key]}`)
}
if (sk.fences % 2 !== 0) bad(`코드펜스 짝이 안 맞음(${sk.fences}개) — 닫히지 않은 블록`)

// 2. frontmatter 키
report.push('\n2. frontmatter 키 보존')
const fz = frontmatterKeys(zh)
const fk = frontmatterKeys(ko)
if (fz === null && fk === null) pass('frontmatter 없음 (양쪽 모두)')
else if (fz === null || fk === null) bad(`frontmatter 존재 여부 불일치 — 원문 ${fz ? '있음' : '없음'}, 번역 ${fk ? '있음' : '없음'}`)
else if (JSON.stringify(fz) === JSON.stringify(fk)) pass(`키 일치: ${fk.join(', ') || '(빈 frontmatter)'}`)
else bad(`키 불일치 — 원문 [${fz.join(', ')}] vs 번역 [${fk.join(', ')}]`)

// 3. 내부 링크 현지화 (이미지 제외 링크가 /zh-cn/ 를 그대로 가리키면 의심)
report.push('\n3. 내부 링크 현지화')
const noFenceKo = ko.replace(/```[\s\S]*?```/g, '')
const koLinks = [...noFenceKo.matchAll(/(?<!\!)\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1])
const strayZh = koLinks.filter((u) => /\/zh-cn\//.test(u))
if (strayZh.length === 0) pass('번역본 링크에 미현지화 /zh-cn/ 없음')
else bad(`내부 링크가 /zh-cn/ 를 가리킴(=/ko-kr/ 로 바꿔야 함): ${strayZh.slice(0, 5).join(' , ')}${strayZh.length > 5 ? ' …' : ''}`)

// 4. 이미지 경로 실제 존재 검증 (상대경로 깊이가 맞아 진짜 파일을 가리키는지)
report.push('\n4. 이미지 경로 실제 존재 검증')
const koDir = dirname(koPath)
const koImgs = [...noFenceKo.matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)/g)].map((m) => m[1])
if (koImgs.length === 0) pass('이미지 없음')
else {
  const broken = []
  for (const u of koImgs) {
    if (/^(https?:|data:)/i.test(u)) continue // 외부/data URI 스킵
    const target = u.startsWith('/') ? resolve(ROOT, 'docs' + u) : resolve(koDir, u)
    if (!existsSync(target)) broken.push(u)
  }
  if (broken.length === 0) pass(`이미지 ${koImgs.length}개 모두 실제 파일 확인됨`)
  else bad(`이미지 ${broken.length}개가 실제 파일을 가리키지 않음(경로 깊이 오류 등으로 깨짐): ${broken.slice(0, 4).join(' , ')}${broken.length > 4 ? ' …' : ''}`)
}

// 5. 인라인 코드 보존 (원문 인라인 `code` 토큰이 번역에 그대로 남아있는지)
report.push('\n5. 인라인 코드 보존')
const noFenceZh = zh.replace(/```[\s\S]*?```/g, '')
const inlineRe = /`([^`\n]+)`/g
const bag = (s) => {
  const m = new Map()
  for (const x of s.matchAll(inlineRe)) {
    const t = x[1].trim()
    if (!t) continue
    m.set(t, (m.get(t) || 0) + 1)
  }
  return m
}
const zhInline = bag(noFenceZh)
const koInline = bag(noFenceKo)
// 원문 인라인 코드 중 식별자성(한자 없음, 길이 2+)인데 번역본에서 사라진 것 = 코드가 번역/변형됐을 의심
const missingInline = []
for (const [tok, n] of zhInline) {
  if (/[一-鿿]/.test(tok)) continue // 순수 중국어 인라인은 번역 대상일 수 있어 제외
  if (tok.length < 2) continue
  const koN = koInline.get(tok) || 0
  if (koN < n) missingInline.push(tok)
}
if (zhInline.size === 0) pass('인라인 코드 없음')
else if (missingInline.length === 0) pass(`인라인 코드 토큰 ${zhInline.size}종 모두 보존됨`)
else bad(`원문 인라인 코드 ${missingInline.length}종이 번역본에서 사라짐(번역/변형 의심): ${missingInline.slice(0, 6).join(' , ')}${missingInline.length > 6 ? ' …' : ''}`)

// 6. 중국어 잔존
report.push('\n6. 중국어(한자) 잔존')
const cjk = cjkHits(ko)
const textCjk = cjk.filter((h) => !h.inFence)
const codeCjk = cjk.filter((h) => h.inFence)
if (cjk.length === 0) pass('한자 없음')
else {
  if (textCjk.length) {
    warn(`본문에 한자 ${textCjk.length}줄 — 미번역 또는 의도적 원어 병기 확인 필요:`)
    textCjk.slice(0, 8).forEach((h) => report.push(`       L${h.n}: ${h.text}`))
    if (textCjk.length > 8) report.push(`       … 외 ${textCjk.length - 8}줄`)
  }
  if (codeCjk.length) {
    warn(`코드블록 내 한자 ${codeCjk.length}줄 — 정책 C상 주석·프롬프트·예시 자연어는 번역돼야 함(코드 식별자만 원문). 검사관이 A2로 확인:`)
    codeCjk.slice(0, 8).forEach((h) => report.push(`       L${h.n}: ${h.text}`))
    if (codeCjk.length > 8) report.push(`       … 외 ${codeCjk.length - 8}줄`)
  }
}

// 7. 금지어 스캔 (distinctive 외래어만 — 짧은 흔한 단어는 검사관 T1 담당)
report.push('\n7. 금지어 스캔 (distinctive 4자+ 외래어, 참고용)')
const forbidden = loadForbidden()
// 한국어는 조사 교착이라 부분일치 오탐이 큼 → 4자 이상 distinctive 토큰만 기계가 본다.
// 3자 이하·흔한 단어(접속/콘솔/제출/가지 등)의 용어 위반은 검사관이 T1로 맥락 판정.
const scanTerms = forbidden.filter((t) => t.replace(/\s/g, '').length >= 4)
const found = scanTerms.filter((term) => noFenceKo.includes(term))
if (forbidden.length === 0) warn('금지어 목록을 불러오지 못함 (glossary.md 확인)')
else if (found.length === 0) pass(`distinctive 금지어 ${scanTerms.length}개 중 검출 0 (단/3자 이하·용어 일관성은 검사관 T1)`)
else warn(`금지어 의심 ${found.length}개: ${found.join(' , ')} (맥락 확인 — 용어 정밀 판정은 검사관 T1)`)

// 8. 빌드 (옵션)
if (doBuild) {
  report.push('\n8. npm run build')
  try {
    execSync('npm run build', { cwd: ROOT, stdio: 'pipe' })
    pass('빌드 성공')
  } catch (e) {
    bad('빌드 실패 — 아래 출력 확인')
    report.push(String(e.stdout || e.message).split('\n').slice(-20).map((l) => '       ' + l).join('\n'))
  }
}

// ---------- 출력 ----------
console.log(report.join('\n'))
console.log(`\n${'─'.repeat(50)}`)
console.log(fail ? '결과: ❌ FAIL (구조/링크/frontmatter hard 위반)' : '결과: ✅ PASS')
console.log(`${'─'.repeat(50)}\n`)
process.exit(fail ? 1 : 0)

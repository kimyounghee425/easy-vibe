#!/usr/bin/env node

import { randomInt } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import process from 'node:process'

const [fileArg, ...extraArgs] = process.argv.slice(2)

if (!fileArg || extraArgs.length) {
  console.error(
    'Usage: node translation/ko-kr/select-review-samples.mjs <localized.md>'
  )
  process.exit(2)
}

const root = process.cwd()
const filePath = resolve(root, fileArg)

if (!existsSync(filePath)) {
  console.error(`Localized file not found: ${relative(root, filePath)}`)
  process.exit(2)
}

function collectParagraphs(markdown) {
  const lines = markdown.split(/\r?\n/)
  const candidates = []
  let section = '문서 시작'
  let paragraph = []
  let startLine = 0
  let fenceMarker = null
  let inFrontmatter = lines[0]?.trim() === '---'

  function flush() {
    if (!paragraph.length) return

    const text = paragraph.join('\n').trim()
    const prose = text
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/`[^`\n]+`/g, ' ')
      .replace(/https?:\/\/\S+/g, ' ')
    const sentenceCount =
      prose.match(/[.!?。！？](?:["'”’)\]]*)?(?=\s|$)/g)?.length ?? 0

    if (sentenceCount >= 2) {
      candidates.push({ section, line: startLine, text })
    }

    paragraph = []
  }

  for (const [index, line] of lines.entries()) {
    if (inFrontmatter) {
      if (index > 0 && line.trim() === '---') inFrontmatter = false
      continue
    }

    const fence = line.match(/^\s*(`{3,}|~{3,})/)
    if (fence) {
      const marker = fence[1][0]
      if (!fenceMarker) {
        flush()
        fenceMarker = marker
      } else if (fenceMarker === marker) {
        fenceMarker = null
      }
      continue
    }
    if (fenceMarker) continue

    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*$/)
    if (heading) {
      flush()
      section = heading[1].replace(/\s+\{#[^}]+\}\s*$/, '')
      continue
    }

    if (!line.trim() || /^\s*\|.*\|\s*$/.test(line)) {
      flush()
      continue
    }

    if (!paragraph.length) startLine = index + 1
    paragraph.push(line)
  }

  flush()
  return candidates
}

function selectStratified(candidates, requestedCount) {
  const count = Math.min(requestedCount, candidates.length)
  const samples = []

  for (let stratum = 0; stratum < count; stratum++) {
    const start = Math.floor((stratum * candidates.length) / count)
    const end = Math.floor(((stratum + 1) * candidates.length) / count)
    const candidateIndex = randomInt(start, end)

    samples.push({
      id: `S${stratum + 1}`,
      stratum: stratum + 1,
      candidateIndex: candidateIndex + 1,
      ...candidates[candidateIndex]
    })
  }

  return samples
}

const candidates = collectParagraphs(readFileSync(filePath, 'utf8'))
const requestedCount = 5

console.log(
  JSON.stringify(
    {
      file: relative(root, filePath),
      method: 'stratified-random',
      requestedCount,
      candidateCount: candidates.length,
      samples: selectStratified(candidates, requestedCount)
    },
    null,
    2
  )
)

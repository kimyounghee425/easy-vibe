import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const toolDir = dirname(fileURLToPath(import.meta.url))
const selector = resolve(toolDir, 'select-review-samples.mjs')

test('selects one paragraph from each document stratum', () => {
  const directory = mkdtempSync(resolve(tmpdir(), 'review-samples-'))
  const file = resolve(directory, 'localized.md')
  const paragraphs = Array.from(
    { length: 10 },
    (_, index) =>
      `## Section ${index + 1}\n\nParagraph ${index + 1} starts here. It has another sentence.`
  )
  const markdown = [
    '---\ntitle: Two sentences. Still frontmatter.\n---',
    ...paragraphs.slice(0, 5),
    '| Column |\n| --- |\n| Table sentence. Another sentence. |',
    '```text\nCode sentence. Another sentence.\n~~~\nStill code. One more sentence.\n```',
    ...paragraphs.slice(5)
  ].join('\n\n')

  try {
    writeFileSync(file, markdown)
    const result = spawnSync(process.execPath, [selector, file], {
      encoding: 'utf8'
    })

    assert.equal(result.status, 0, result.stdout + result.stderr)
    const output = JSON.parse(result.stdout)
    assert.equal(output.method, 'stratified-random')
    assert.equal(output.candidateCount, 10)
    assert.equal(output.samples.length, 5)

    for (const [index, sample] of output.samples.entries()) {
      assert.equal(sample.stratum, index + 1)
      assert.ok(sample.candidateIndex >= index * 2 + 1)
      assert.ok(sample.candidateIndex <= index * 2 + 2)
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

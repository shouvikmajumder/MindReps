import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eligible } from './check-issue.mjs'

test('only owner-approved, open MindReps issues run', () => {
  const issue = { number: 4, state: 'open', user: { login: 'shouvikmajumder' }, labels: [{ name: 'symphony-ready' }] }
  assert.equal(eligible(issue, 4), true)
  for (const change of [{ user: { login: 'visitor' } }, { labels: [] }, { state: 'closed' }, { pull_request: {} }, { number: 5 }]) {
    assert.equal(eligible({ ...issue, ...change }, 4), false)
  }
})

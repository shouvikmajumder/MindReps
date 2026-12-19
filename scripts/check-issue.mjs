import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'

export function eligible(issue, number) {
  return issue.number === number && issue.state === 'open' && !issue.pull_request &&
    issue.user?.login === 'shouvikmajumder' &&
    issue.labels?.some(label => label.name === 'symphony-ready') === true
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const match = /^GH-([1-9][0-9]*)$/.exec(basename(process.cwd()))
  if (!match) throw new Error('Expected a GitHub issue workspace')
  const number = Number(match[1])
  const response = await fetch('https://api.github.com/repos/shouvikmajumder/MindReps/issues/' + number, {
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  })
  if (!response.ok || !eligible(await response.json(), number)) {
    throw new Error('Cannot verify a ready, open issue authored by the repository owner')
  }
}

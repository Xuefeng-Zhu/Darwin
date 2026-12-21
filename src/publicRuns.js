import { unzipSync, strFromU8 } from 'fflate'
import { grade } from '../engine/live/score.mjs'
const frames = new Map()
export const archive = (id) => '/experiments/' + id + '.zip'
export const frameURL = (id, file) =>
  file === id + '.jpg' ? '/experiments/' + file : frames.get(id + '/' + file)
export async function readReport(path) {
  const id = path.slice(1)
  if (!id) return (await fetch('/experiments/list.json')).json()
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid experiment link.')
  const resp = await fetch(archive(id))
  if (!resp.ok) throw Error('This experiment is not in the public collection.')
  const data = unzipSync(new Uint8Array(await resp.arrayBuffer()))
  const report = JSON.parse(strFromU8(data['report.json']))
  for (const [name, bytes] of Object.entries(data)) {
    if (!name.startsWith('frames/') || !name.endsWith('.jpg')) continue
    const key = id + '/' + name.slice(7)
    if (!frames.has(key))
      frames.set(key, URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })))
  }
  return report
}
export function audit(report) {
  const scores = report.variants.map((v) => ({
    ...v,
    grade: grade(v.trials, report.variants[0].trials),
  }))
  const best = scores
    .filter((v) => !v.repeatOf && v.grade.eligible)
    .sort((a, b) => b.grade.score - a.grade.score)[0]
  const match =
    best?.id === report.winner &&
    scores.every(
      (v, i) =>
        v.grade.score === report.variants[i].grade.score &&
        v.grade.eligible === report.variants[i].grade.eligible,
    )
  const total = scores.flatMap((v) => v.trials).filter((t) => t.complete && !t.invalid).length
  return match
    ? 'Recomputed from ' +
        total +
        ' recorded trials in your browser. All scores and the selection match.'
    : 'Recorded results differ from the recomputed scores.'
}

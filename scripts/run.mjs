const origin = 'http://127.0.0.1:' + (process.env.PORT || 4387)
const mode = process.argv[2] || 'offline'
const res = await fetch(origin + '/api/run?mode=' + mode + '&goal=balanced', {
  method: 'POST',
  headers: { origin, 'x-darwin': 'run' },
})
const run = await res.json()
if (!res.ok) throw Error(run.error)
let n = 0
while (true) {
  const { current: r } = await (await fetch(origin + '/api/state')).json()
  if (r.id !== run.id) throw Error('Run replaced')
  for (const e of r.events.slice(n)) console.log(e.ms, e.message)
  n = r.events.length
  if (r.status !== 'running') {
    for (const [id, row] of Object.entries(r.rows))
      console.log(
        id,
        row.design,
        row.costs,
        row.checks?.filter((c) => !c.pass),
      )
    console.log(r.status, r.id)
    if (r.status !== 'done') process.exitCode = 1
    break
  }
  await new Promise((resolve) => setTimeout(resolve, 600))
}

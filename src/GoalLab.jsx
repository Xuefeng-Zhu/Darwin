import React, { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Globe,
  ScanSearch,
  LoaderCircle,
  LockKeyhole,
  Download,
  Check,
  History,
} from 'lucide-react'
import './goal.css'

const examples = [
  [
    'Python.org',
    'https://www.python.org/',
    'Help visitors find the privacy notice and legal statements.',
  ],
  [
    'Django',
    'https://www.djangoproject.com/',
    'Help contributors find GitHub, bug reporting guidelines and Discord.',
  ],
]
async function post(path, data) {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'x-darwin': 'run', 'content-type': 'application/json' },
    body: JSON.stringify(data),
  })
  const value = await res.json()
  if (!res.ok) throw Error(value.error || 'Could not complete this request.')
  return value
}
export const launch = (plan, ids = plan.tasks.map((t) => t.id)) =>
  post('launch', { planId: plan.id, ids })
function Destinations({ plan, selected, toggle }) {
  return (
    <div className="destinations">
      {plan.tasks.map((task) => (
        <label key={task.id}>
          {toggle ? (
            <input
              type="checkbox"
              checked={selected.includes(task.id)}
              onChange={() => toggle(task.id)}
            />
          ) : (
            <LockKeyhole size={16} />
          )}
          <span>
            <b>{task.intent}</b>
            <small>
              {task.name} → {task.url}
            </small>
          </span>
        </label>
      ))}
    </div>
  )
}
export function LockedPlan({ project, save, exp }) {
  const { plan, calls } = project
  return (
    <details className="locked">
      <summary>
        <LockKeyhole size={15} /> {plan.tasks.length} locked tasks · {plan.visible} visible links ·
        View plan &amp; Nexus usage
      </summary>
      <p>Original goal · {plan.goal}</p>
      <Destinations plan={plan} />
      <p>{plan.criteria.join(' ')}</p>
      <div className="callList">
        {[{ stage: 'discover', ...plan.discovery }, ...calls].map((c, i) => (
          <small key={i}>
            {c.stage} · {c.model} · {c.tokens ?? '—'} tokens{' '}
            {c.accepted === false ? '· rejected' : ''}
          </small>
        ))}
      </div>
      <button
        className="smallbtn"
        onClick={() => save('darwin-plan.json', JSON.stringify(plan, null, 2))}
      >
        <Download size={15} /> Test plan
      </button>
      <button
        className="smallbtn"
        onClick={() => save('darwin-report.json', JSON.stringify(exp, null, 2))}
      >
        <Download size={15} /> Run report
      </button>
    </details>
  )
}

export function GoalLab({
  data,
  openHistory,
  openRun,
  started,
  manual,
  setManual,
  address,
  setAddress,
  analyze,
  error,
  reading,
}) {
  const [goal, setGoal] = useState('')
  const [plan, review] = useState(null)
  const [selected, select] = useState([])
  const [phase, setPhase] = useState('')
  const [notice, warn] = useState('')
  const [snapshot, capture] = useState(null)
  const edit = () => {
    review(null)
    warn('')
  }
  const pick = (url, task) => {
    edit()
    setAddress(url)
    setGoal(task)
  }
  async function submit(e) {
    e.preventDefault()
    warn('')
    if (manual) return analyze(e)
    try {
      if (plan) {
        setPhase('Starting browser checks…')
        started(await launch(plan, selected))
        return
      }
      let site = snapshot
      if (site?.address !== address.trim()) {
        setPhase('Capturing a read-only page…')
        site = await post('import?url=' + encodeURIComponent(address.trim()))
        capture({ ...site, address: address.trim() })
      }
      setPhase('Nexus is reviewing ' + site.links.length + ' visible links…')
      const next = await post('discover', { siteId: site.id, goal })
      review(next)
      select(next.tasks.map((t) => t.id))
    } catch (e) {
      warn(e.message)
    } finally {
      setPhase('')
    }
  }
  const busy = !!phase || reading
  return (
    <div className="goalLab">
      <div className="gtitle">
        <h1>{plan ? 'Review your tests' : 'Optimize a website journey'}</h1>
        <p>
          {plan
            ? 'Choose which destinations every design must reach.'
            : 'Describe what visitors need to find. Darwin tests faster routes on a local copy.'}
        </p>
      </div>
      <form className="composer" onSubmit={submit}>
        {!plan ? (
          <>
            <div className="modebar">
              <button
                type="button"
                disabled={busy || !data.nexus}
                aria-pressed={!manual}
                onClick={() => {
                  edit()
                  setManual(false)
                }}
              >
                Nexus Auto
              </button>
              <button
                type="button"
                disabled={busy}
                aria-pressed={manual}
                onClick={() => {
                  edit()
                  setManual(true)
                }}
              >
                Pick links manually
              </button>
            </div>
            <label className="gfield">
              Public website
              <div>
                <Globe size={19} />
                <input
                  type="url"
                  required
                  disabled={busy}
                  maxLength={2048}
                  placeholder="https://example.com"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value)
                    warn('')
                  }}
                />
              </div>
            </label>
            {!manual && (
              <label className="gfield">
                Visitor goal
                <textarea
                  required
                  disabled={busy}
                  maxLength={400}
                  value={goal}
                  onChange={(e) => {
                    setGoal(e.target.value)
                    warn('')
                  }}
                  placeholder="Help new users find the installation guide and API reference."
                />
              </label>
            )}
            <div className="gcontrols">
              <span>
                Try{' '}
                {examples.map(([name, url, task]) => (
                  <button key={name} type="button" disabled={busy} onClick={() => pick(url, task)}>
                    {name}
                    <ArrowUpRight size={13} />
                  </button>
                ))}
              </span>
              <button
                className="action"
                disabled={busy || (!manual && (!data.nexus || !goal.trim()))}
              >
                {busy ? (
                  <>
                    <LoaderCircle className="spin" size={17} />
                    {phase || 'Reading page…'}
                  </>
                ) : (
                  <>
                    <ScanSearch size={17} />
                    {manual ? 'Analyze URL' : 'Discover tests'}
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="planTitle">
              <b>{new URL(plan.sourceUrl).hostname}</b> · {plan.considered} of {plan.visible} links
              analyzed<p>{plan.goal}</p>
            </div>
            <Destinations
              plan={plan}
              selected={selected}
              toggle={(id) =>
                !busy &&
                select(selected.includes(id) ? selected.filter((k) => k !== id) : [...selected, id])
              }
            />
            <p className="ghelp">{plan.criteria.join(' ')}</p>
            <div className="gcontrols">
              <button type="button" disabled={busy} onClick={edit}>
                Edit goal
              </button>
              <button className="action" disabled={busy || !selected.length}>
                {phase ||
                  'Lock & run ' + selected.length + ' task' + (selected.length === 1 ? '' : 's')}
                <ArrowRight size={16} />
              </button>
            </div>
          </>
        )}
        {(notice || error) && <p role="alert">{notice || error}</p>}
      </form>
      <p className="ghelp">
        {manual
          ? 'Choose links on a captured page. You can run with local presets.'
          : plan
            ? 'Nexus generates three designs, then recombines passing designs. Up to four more model requests.'
            : 'Nexus receives your goal, public link labels and test metrics. Discovery uses one model request. Only public navigation is tested.'}
        {snapshot && !plan && snapshot.address === address.trim() && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              capture(null)
              warn('')
            }}
          >
            Refresh snapshot
          </button>
        )}
      </p>
      <div className="recentTitle">
        <h2>Recent experiments</h2>
        <button disabled={busy} onClick={openHistory}>
          <History size={15} /> View history
        </button>
      </div>
      {data.history.slice(0, 3).map((h) => (
        <button key={h.id} className="recentRun" disabled={busy} onClick={() => openRun(h)}>
          <span>
            <b>{h.title}</b>
            <small>{h.objective || h.goal}</small>
          </span>
          <small>
            {h.status === 'done' ? 'Completed' : h.status} ·{' '}
            {new Date(h.started).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </small>
          <ChevronRight size={17} />
        </button>
      ))}
      <p className="ghelp">
        For simulated purchases, open the <a href="/?legacy&new">Shopify Hydrogen checkout lab</a>.
      </p>
    </div>
  )
}

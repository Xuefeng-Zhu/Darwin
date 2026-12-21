import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  History,
  Plus,
  Globe2,
  Monitor,
  Smartphone,
  RefreshCw,
  Check,
  Play,
  Pause,
  Download,
  Upload,
  LoaderCircle,
  Square,
  Clock3,
  MousePointer2,
  SlidersHorizontal,
  ArrowDown,
  ArrowUp,
  ScanLine,
  ShieldCheck,
  RotateCcw,
  GitFork,
  Search,
  Layers,
  AlertCircle,
  PanelTop,
  FileCheck2,
  Milestone,
} from 'lucide-react'
import './work.css'

import { readReport, archive, frameURL, audit } from './publicRuns.js'
const hosted = import.meta.env.MODE === 'hosted'
const repo = 'https://github.com/Xuefeng-Zhu/Darwin'
const localLink = (url, goal) => 'http://127.0.0.1:4387/?new#' + new URLSearchParams({ url, goal })
const draft = new URLSearchParams(location.hash.slice(1))
const api = '/api/live'
async function call(path = '', body) {
  if (hosted) return readReport(path)
  const response = await fetch(
    api + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-darwin': 'run' },
          body: JSON.stringify(body),
        }
      : {},
  )
  const data = await response.json()
  if (!response.ok) throw Error(data.error || 'Local workspace unavailable.')
  return data
}
const link = (id, file) => (hosted ? frameURL(id, file) : api + '/' + id + '/frames/' + file)
const date = (t) =>
  new Date(t).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
const title = (id) => (id === 'E' ? 'Evolved' : id === 'Original' ? id : 'Variant ' + id)
const status = (v) =>
  v.repeatOf
    ? 'Retest of ' + v.repeatOf
    : v.grade
      ? v.grade.eligible
        ? 'Qualified'
        : 'Excluded'
      : v.trials.length + ' tests'
const score = (v) => v?.grade?.score?.toFixed(2) ?? '—'
const deviceNames = ['desktop', 'mobile']
function Mark({ small = false }) {
  return (
    <svg
      viewBox="0 0 44 44"
      width={small ? 28 : 36}
      fill="none"
      stroke="currentColor"
      strokeWidth="4.4"
    >
      <path d="M6 36V8h10a14 14 0 1 1 0 28H6m0 0L33 9M15 17l-9 9M21 8 6 23" />
    </svg>
  )
}
function Diagram() {
  return (
    <svg className="diagram" viewBox="0 0 280 90" fill="none" aria-hidden="true">
      <defs>
        <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".82" fill="#b4c5bd" />
        </pattern>
      </defs>
      <rect width="280" height="90" fill="url(#dots)" />
      <g stroke="#77a293" strokeWidth="1.5">
        <path d="M14 45H45C78 45 69 15 104 15H172C205 15 199 45 229 45H251" />
        <path d="M14 45H142M43 45C78 45 69 75 104 75H138" strokeDasharray="4 3" />
      </g>
      <path
        d="M11 45H45C78 45 69 75 104 75H165C203 75 196 45 230 45H255"
        stroke="#096349"
        strokeWidth="3"
      />
      {[
        [14, 45],
        [102, 15],
        [102, 45],
        [102, 75],
        [174, 15],
        [174, 75],
        [255, 45],
      ].map(([x, y], i) => (
        <circle
          key={x + ':' + y}
          cx={x}
          cy={y}
          r={i === 6 ? 10 : 5.5}
          stroke="#11573f"
          strokeWidth="2"
          fill={i === 6 ? '#ccfa74' : '#fff'}
        />
      ))}
      <path d="M136 40l10 10m0-10-10 10" stroke="#b5664b" strokeWidth="2.5" />
    </svg>
  )
}
function Device({ device, set }) {
  return (
    <div className="switch">
      {deviceNames.map((d) => (
        <button key={d} aria-pressed={device === d} onClick={() => set(d)}>
          {d === 'desktop' ? <Monitor /> : <Smartphone />}
          {d}
        </button>
      ))}
    </div>
  )
}
function Notice({ children }) {
  return children ? (
    <div className="notice" role="alert">
      <AlertCircle />
      {children}
    </div>
  ) : null
}
function Home({ data, start, opening, open, error }) {
  const [url, U] = useState(hosted ? '' : draft.get('url') || ''),
    [goal, G] = useState(hosted ? '' : draft.get('goal') || ''),
    [filter, F] = useState(''),
    [message, M] = useState(''),
    [imported, I] = useState(null)
  const file = useRef()
  const load = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      if (f.size > 128000) throw Error()
      const obj = JSON.parse(await f.text())
      if (
        obj.schema !== 'darwin.test.1' ||
        typeof obj.url !== 'string' ||
        typeof obj.goal !== 'string'
      )
        throw Error()
      U(obj.url)
      G(obj.goal)
      I(obj)
      M('')
    } catch {
      M('Choose test.json from a Darwin experiment bundle.')
    }
  }
  const items = data.records.filter((r) =>
    (r.host + ' ' + r.goal).toLowerCase().includes(filter.toLowerCase()),
  )
  return (
    <main className="workspace home">
      <div className="intro">
        <div>
          <div className="kicker">
            <span /> {hosted ? 'DARWIN WORKSPACE' : 'NEW EXPERIMENT'}
          </div>
          <h1>Test a website journey</h1>
          <p>
            {hosted
              ? 'Explore real browser trials, compare designs and check the winning score.'
              : 'Give Darwin a goal. Compare the original path with changes to the page.'}
          </p>
        </div>
        <Diagram />
      </div>
      {hosted && (
        <div className="canvas spotlight">
          <div>
            <span className="kicker">FEATURED EXPERIMENT · 30 TRIALS</span>
            <h2>Which would help a reader find a book?</h2>
            <p>
              Move Science Fiction up the list or make the label easier to read? Compare both with
              the original and the evolved design.
            </p>
            <button className="btn primary" onClick={() => open(data.records[0].id)}>
              Explore the results <ArrowRight />
            </button>
          </div>
          <img
            alt="Books to Scrape during a real browser trial"
            src={link(data.records[0].id, data.records[0].cover)}
          />
        </div>
      )}
      {hosted ? (
        <details className="canvas launch">
          <summary>Test your own URL with the local runner</summary>
          <p>
            Run Playwright and Nexus on your computer. Your URL and goal will be prefilled for
            review.{' '}
            <a href={repo + '#start-on-your-computer'} target="_blank" rel="noreferrer">
              Setup instructions ↗
            </a>
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              window.open(localLink(url, goal), '_blank', 'noopener,noreferrer')
            }}
          >
            <label>
              Public website
              <input
                type="url"
                value={url}
                placeholder="https://example.com"
                required
                onChange={(e) => U(e.target.value)}
              />
            </label>
            <label>
              Visitor goal
              <input
                value={goal}
                maxLength={500}
                placeholder="Find the installation guide"
                required
                onChange={(e) => G(e.target.value)}
              />
            </label>
            <button className="btn" disabled={!goal.trim() || !url.trim()}>
              Open locally <ArrowUpRight />
            </button>
          </form>
        </details>
      ) : (
        <form
          className="canvas setup"
          onSubmit={(e) => {
            e.preventDefault()
            start({ url: url.trim(), goal: goal.trim() })
          }}
        >
          <div className="formLabels">
            <label htmlFor="url">Public website</label>
            <button type="button" className="light" onClick={() => file.current.click()}>
              <Upload />
              Import test
            </button>
            <input type="file" ref={file} hidden accept="application/json" onChange={load} />
          </div>
          <div className="url">
            <Globe2 />
            <input
              id="url"
              type="url"
              autoComplete="off"
              placeholder="https://example.com"
              required
              value={url}
              onChange={(e) => {
                U(e.target.value)
                I(null)
              }}
            />
          </div>
          <div className="formLabels">
            <label htmlFor="goal">Visitor goal</label>
            <small>{goal.length} / 500</small>
          </div>
          <textarea
            id="goal"
            value={goal}
            placeholder="Find a pair of running shoes under $100 that are available in size 42."
            maxLength={500}
            required
            onChange={(e) => {
              G(e.target.value)
              I(null)
            }}
          />
          {imported && (
            <div className="imported">
              <b>Saved checks · current website only</b>
              <p>Verify replays these steps without Nexus. Start experiment creates a new plan.</p>
              {Array.isArray(imported.conditions) &&
                imported.conditions.map((c, i) => <p key={i}>{String(c)}</p>)}
              {Array.isArray(imported.steps) &&
                imported.steps.map((s, i) => (
                  <p key={i}>
                    {i + 1}. {String(s?.name)} {String(s?.value || '')}
                  </p>
                ))}
            </div>
          )}
          <div className="recipe">
            <span>
              <Monitor />
              Desktop × 3
            </span>
            <span>
              <Smartphone />
              Mobile × 3
            </span>
            <span>
              <ShieldCheck />
              Read-only
            </span>
          </div>
          <div className="footrow">
            <p>
              Only public pages. Nexus receives your goal, selected public text and test metrics.
              Uses your Fireworks allowance.
            </p>
            {imported && (
              <button
                type="button"
                className="btn"
                disabled={opening || !!data.active}
                onClick={() => start({ action: 'verify', test: imported })}
              >
                Verify current site
              </button>
            )}
            <button
              className="btn primary"
              disabled={opening || !data.nexus || !goal.trim() || !url.trim() || !!data.active}
            >
              {opening ? <LoaderCircle className="spin" /> : <ArrowRight />}Start experiment
            </button>
          </div>
          <Notice>
            {message ||
              error ||
              (!data.nexus ? 'Nexus is unavailable. Configure the local key before starting.' : '')}
          </Notice>
        </form>
      )}
      <div className="recents">
        <h2>
          {hosted ? 'Recorded experiments' : 'Experiments'} <small>{data.records.length}</small>
        </h2>
        {data.records.length > 2 && (
          <label className="search">
            <Search />
            <input
              value={filter}
              onChange={(e) => F(e.target.value)}
              placeholder="Find a run"
              aria-label="Find a run"
            />
          </label>
        )}
      </div>
      <div className="listing canvas">
        {items.length === 0 ? (
          <p className="quiet">
            {filter
              ? 'No matching experiments.'
              : 'Your experiments and their browser evidence will appear here.'}
          </p>
        ) : (
          items.map((r) => (
            <button className="listingRow" key={r.id} onClick={() => open(r.id)}>
              {r.cover ? <img src={link(r.id, r.cover)} alt="" /> : <PanelTop />}
              <div>
                <strong>{r.host}</strong>
                <span>{r.goal}</span>
              </div>
              <small>{date(r.created)}</small>
              <span className={'status ' + r.status}>
                {r.status === 'running'
                  ? r.phase
                  : r.status === 'done'
                    ? r.winner
                      ? title(r.winner)
                      : 'Reviewed'
                    : r.status}
              </span>
              <ChevronRight />
            </button>
          ))
        )}
      </div>
      <div className="subfoot">
        {hosted ? <a href={repo}>Get Darwin on GitHub ↗</a> : <span>Stored on this computer</span>}
        <a href="/?legacy">
          <History />
          Earlier demos &amp; snapshots
          <ArrowUpRight />
        </a>
      </div>
    </main>
  )
}
function Shot({ r, frame, device, alt }) {
  return (
    <div className={'shot ' + (device || 'desktop')}>
      {frame?.file ? (
        <img key={frame.file} src={link(r.id, frame.file)} alt={alt || frame.label} />
      ) : (
        <div className="blank">No frame recorded</div>
      )}
    </div>
  )
}
function Log({ r }) {
  return (
    <div className="trace">
      {[...r.events].reverse().map((e, i) => (
        <div key={i}>
          <time>{new Date(e.time).toLocaleTimeString('en-GB')}</time>
          <span>{e.message}</span>
        </div>
      ))}
    </div>
  )
}
function Live({ r, stop }) {
  const phases = ['verify', 'retest'].includes(r.action)
    ? ['Open', 'Revalidate', 'Test', 'Report']
    : ['Open', 'Understand', 'Explore', 'Design', 'Test', 'Evolve', 'Report']
  const count = r.variants.flatMap((v) => v.trials).filter((t) => t.complete && !t.invalid).length
  return (
    <div className="canvas live">
      <div className="rail">
        {phases.map((x, i) => (
          <span
            key={x}
            className={i < phases.indexOf(r.phase) ? 'past' : r.phase === x ? 'now' : ''}
          >
            {i < phases.indexOf(r.phase) ? (
              <Check />
            ) : r.phase === x ? (
              <LoaderCircle className="spin" />
            ) : (
              i + 1
            )}{' '}
            {x}
          </span>
        ))}
      </div>
      <div className="liveGrid">
        <div>
          <div className="slot">
            <strong>{r.live?.version || r.host}</strong>
            <small>
              {r.live?.device} {r.live?.label || 'Opening a fresh visitor session'}
            </small>
          </div>
          {r.live ? (
            <Shot r={r} frame={r.live} device={r.live.device} />
          ) : (
            <div className="opening">
              <Diagram />
              <p>{r.events.at(-1)?.message || 'Preparing browser'}</p>
            </div>
          )}
        </div>
        <aside>
          <div className="slot">
            <strong>Run activity</strong>
            <small>{count} valid tests</small>
          </div>
          <Log r={r} />
        </aside>
      </div>
      <div className="footrow">
        <small>
          {r.calls.length} / {r.limits.calls} model requests · {r.limits.minutes} min limit ·{' '}
          {r.limits.actions} actions per trial · Live browser frames
        </small>
        <button className="btn" onClick={stop}>
          <Square />
          Stop run
        </button>
      </div>
    </div>
  )
}
function Evidence({ r }) {
  return (
    <div className="canvas proofText">
      <div className="slot">
        <h3>
          <FileCheck2 /> Goal evidence
        </h3>
        <small>Original content</small>
      </div>
      {r.route?.evidence && (
        <>
          <p className="answer">{r.route.evidence.answer}</p>
          <p className="address">{r.route.evidence.url}</p>
        </>
      )}
      {r.plan?.criteria.map((q, i) => (
        <div className="fact" key={i}>
          {r.route?.evidence ? <Check /> : <AlertCircle />}
          <div>
            {q}
            {r.route?.evidence?.quotes[i] && (
              <blockquote>“{r.route.evidence.quotes[i]}”</blockquote>
            )}
          </div>
        </div>
      ))}
      {r.routes.map((x, i) => (
        <details key={i}>
          <summary>
            {x.tag}{' '}
            {x === r.route ||
            (x.evidence &&
              r.route?.evidence &&
              x.steps.map((s) => s.key).join() === r.route.steps.map((s) => s.key).join())
              ? '· Baseline path '
              : ''}
            · {x.device} · {x.status || 'incomplete'} · {x.steps.length} controls
          </summary>
          {x.steps.map((s, j) => (
            <p key={j}>
              <b>
                {j + 1}. {s.name}
              </b>{' '}
              {x.notes?.[j]}{' '}
              {s.elapsedMs ? (
                <small> · {(s.elapsedMs / 1000).toFixed(1)} s incl. recording</small>
              ) : null}
            </p>
          ))}
          <p>{x.issue}</p>
          <div className="routeFilm">
            {x.frames.map((f) => (
              <a key={f.file} href={link(r.id, f.file)} target="_blank" rel="noreferrer">
                <img loading="lazy" src={link(r.id, f.file)} alt={f.label} />
                <small>{f.label}</small>
              </a>
            ))}
          </div>
        </details>
      ))}
    </div>
  )
}
function Version({ r, value, set, preview = false, device }) {
  return (
    <select aria-label="Version" value={value} onChange={(e) => set(e.target.value)}>
      {r.variants.map((v) => (
        <option
          key={v.id}
          value={v.id}
          disabled={preview && !v.trials.some((t) => t.pass && t.device === device)}
        >
          {title(v.id)}
          {r.winner === v.id ? ' · Selected' : ''}
        </option>
      ))}
    </select>
  )
}
const parts = [
  ['success', 'Success', 40],
  ['steps', 'Actions', 20],
  ['time', 'Browser time', 15],
  ['find', 'Discovery¹', 15],
  ['visual', 'Visual¹', 10],
]
function Outcome({ r, original }) {
  const w = r.variants.find((v) => v.id === r.winner)
  if (!w || w === original || !w.grade?.devices || !original?.grade?.devices) return null
  const delta = w.grade.score - original.grade.score
  const actions = deviceNames.map((d) => [
    original.grade.devices[d].actions,
    w.grade.devices[d].actions,
  ])
  const unchanged = actions.every(([a, b]) => a === b)
  return (
    <div className="impact">
      <b>
        {title(w.id)} · +{delta.toFixed(2)} points
      </b>
      <p>
        {actions
          .map(([a, b], i) => deviceNames[i] + ' ' + a + ' → ' + b + ' actions')
          .join('  ·  ')}
      </p>
      <small>
        {unchanged ? 'Same action count. ' : ''}Timing can fluctuate across these three visits per
        device. Check the replay before adopting a change.
      </small>
    </div>
  )
}
function Overview({ r, select, compare }) {
  const v = r.variants.find((v) => v.id === select) || r.variants[0]
  const original = r.variants[0]
  return (
    <>
      {original && (
        <div className="canvas ladder">
          <div className="slot">
            <h3>
              <GitFork /> Selection
            </h3>
            <small>Scores out of 100</small>
          </div>
          <Outcome r={r} original={original} />
          <div className="scrollx">
            <table>
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Desktop</th>
                  <th>Mobile</th>
                  <th>Actions²</th>
                  <th>Time²</th>
                  <th>Score</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {r.variants.map((row) => (
                  <tr key={row.id} className={row.id === r.winner ? 'selected' : ''}>
                    <td>
                      <button onClick={() => compare(row.id)}>
                        {title(row.id)} <ChevronRight />
                      </button>
                    </td>
                    {deviceNames.map((device) => {
                      const trials = row.trials.filter(
                        (t) => t.complete && !t.invalid && t.device === device,
                      )
                      return (
                        <td key={device}>
                          {trials.filter((t) => t.pass).length}/{trials.length}
                        </td>
                      )
                    })}
                    {['actions', 'ms'].map((key) => (
                      <td key={key}>
                        {row.grade?.devices
                          ? deviceNames
                              .map((d) =>
                                key === 'ms'
                                  ? (row.grade.devices[d].ms / 1000).toFixed(2) + 's'
                                  : row.grade.devices[d][key],
                              )
                              .join(' / ')
                          : '—'}
                      </td>
                    ))}
                    <td>
                      <b>{score(row)}</b>
                    </td>
                    <td>
                      <span
                        className={
                          'status ' +
                          (row.id === r.winner
                            ? 'done'
                            : row.grade && !row.grade.eligible
                              ? 'blocked'
                              : '')
                        }
                      >
                        {row.id === r.winner ? 'Selected' : status(row)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">
            ² Medians for desktop / mobile. Successful trials only. Each viewport must match or
            exceed the original success rate.
          </p>
        </div>
      )}
      {v && (
        <div className="cols">
          <div className="canvas panel">
            <div className="slot">
              <h3>Score breakdown</h3>
              <Version r={r} value={v.id} set={(x) => compare(x, false)} />
            </div>
            {parts.map(([key, name, max]) => {
              const val = v.grade?.parts?.[key]
              return (
                <div key={key} className="meter">
                  <span>{name}</span>
                  <i>
                    <b style={{ width: ((val || 0) / max) * 100 + '%' }} />
                  </i>
                  <strong>
                    {val?.toFixed(1) ?? '—'} / {max}
                  </strong>
                </div>
              )
            })}
            <p className="hint">
              ¹ Estimates from visibility, scroll depth, type size and layout. These scores do not
              measure conversion or user preference.
            </p>
            <details>
              <summary>How the score is calculated</summary>
              <p>
                Both viewports have equal weight. Success is the observed pass fraction. Actions and
                browser time use the original median divided by the sum of both medians, multiplied
                by the component weight. Page waits count toward browser time. Planning and
                recording are excluded.
              </p>
              <p>
                Discovery estimates include initial visibility, number of controls and scrolls.
                Visual estimates use rendered text size, target height and overflow. View the
                underlying readings in Replay.
              </p>
            </details>
          </div>
          <div className="canvas panel">
            <div className="slot">
              <h3>
                <SlidersHorizontal />
                {title(v.id)}
              </h3>
            </div>
            <p>{v.reason}</p>
            {v.ops.map((o, i) => (
              <div className="change" key={i}>
                <small>{o.from ? 'From ' + o.from.join(' + ') : 'Step ' + (o.at + 1)}</small>
                <strong>{o.description}</strong>
                <span>
                  {o.target}
                  {o.label ? ' → ' + o.label : ''}
                </span>
              </div>
            ))}
            {v.repeatOf && <p>Identical to {v.repeatOf}. Counted as a retest.</p>}
            <Notice>{v.grade?.reason}</Notice>
            {v.ops.length > 0 && (
              <p className="hint">
                Temporary browser edits only. Switch to Original to discard all changes.
              </p>
            )}
            {v.trials.flatMap((t) =>
              (t.filterChecks || []).map((c) => (
                <p key={t.device + c.index}>
                  {t.device} · {c.label} · {c.result}
                </p>
              )),
            )}
            {!v.trials.some((t) => t.filterChecks?.length) && (
              <p className="hint">
                Only the recorded task was checked. Other parameter values remain unverified.
              </p>
            )}
            {v.trials
              .filter((t) => t.issue)
              .map((t, i) => (
                <p key={i}>
                  {t.device} · Round {t.round} · {t.issue}
                </p>
              ))}
            <button className="btn" onClick={() => compare(v.id)}>
              Inspect frames <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {r.hypothesis && r.diagnosis && (
        <div className="canvas panel">
          <h3>
            Navigation diagnosis <small> · Nexus hypothesis</small>
          </h3>
          <p>{r.hypothesis}</p>
          {r.diagnosis.map((d) => (
            <p key={d.at}>
              <b>
                {d.step}. {d.name}
              </b>{' '}
              · {d.observation} {d.y} px from top.
            </p>
          ))}
        </div>
      )}
      <Evidence r={r} />
    </>
  )
}
function Replay({ r, value, set }) {
  const [device, D] = useState('desktop'),
    [round, R] = useState(1),
    [index, I] = useState(0),
    [play, P] = useState(false)
  const choices = value === 'Original' ? ['Original'] : ['Original', value]
  const trials = choices.map((id) =>
    r.variants
      .find((v) => v.id === id)
      ?.trials.filter((t) => t.device === device && t.round === round)
      .at(-1),
  )
  const max = Math.max(0, ...trials.map((t) => (t?.frames.length || 1) - 1))
  useEffect(() => {
    I(0)
    P(false)
  }, [device, round, value])
  useEffect(() => {
    if (!play) return
    if (index >= max) {
      P(false)
      return
    }
    const t = setTimeout(() => I(index + 1), 900)
    return () => clearTimeout(t)
  }, [play, index, max])
  return (
    <div className="canvas panel">
      <div className="slot">
        <Device device={device} set={D} />
        <div className="controls">
          <select aria-label="Trial" value={round} onChange={(e) => R(+e.target.value)}>
            {[1, 2, 3].map((i) => (
              <option key={i} value={i}>
                Round {i}
              </option>
            ))}
          </select>
          <Version r={r} value={value} set={set} />
        </div>
      </div>
      <div className={choices.length > 1 ? 'cols replay' : 'replay'}>
        {trials.map((t, j) => {
          const frame = t?.frames[Math.min(index, t.frames.length - 1)]
          return (
            <div key={j}>
              <div className="slot">
                <b>{title(choices[j])}</b>
                <small>
                  {t?.pass ? 'Passed' : t?.invalid ? 'Inconclusive' : 'Incomplete or failed'} ·{' '}
                  {t?.actions ?? '—'} actions
                </small>
              </div>
              <Shot r={r} frame={frame} device={device} />
              <p>{frame?.label}</p>
              <Notice>{t?.issue}</Notice>
              {t && (
                <details>
                  <summary>Browser readings</summary>
                  {t.metrics.map((m, i) => (
                    <p key={i}>
                      {m.action || m.name} · {m.visible ? 'In view' : 'Outside viewport'} ·{' '}
                      {m.scrolls} scrolls · {m.font.toFixed(1)} px text · {m.height} px height ·{' '}
                      {m.overflow} px overflow
                    </p>
                  ))}
                </details>
              )}
            </div>
          )
        })}
      </div>
      <div className="player">
        <button
          aria-label="Previous frame"
          disabled={!index}
          onClick={() => {
            P(false)
            I(index - 1)
          }}
        >
          <ChevronLeft />
        </button>
        <button
          className="btn primary"
          onClick={() => {
            if (index === max) I(0)
            P(!play)
          }}
        >
          {play ? <Pause /> : <Play />}
          {play ? 'Pause' : 'Play'}
        </button>
        <button
          aria-label="Next frame"
          disabled={index >= max}
          onClick={() => {
            P(false)
            I(index + 1)
          }}
        >
          <ChevronRight />
        </button>
        <input
          type="range"
          aria-label="Frame"
          min="0"
          max={max}
          value={index}
          onChange={(e) => {
            I(+e.target.value)
            P(false)
          }}
        />
        <small>
          {index + 1} / {max + 1}
        </small>
      </div>
      <p className="hint">
        Recorded browser frames. Timing follows frame order, not task duration.
      </p>
    </div>
  )
}
function TryView({ r, initial }) {
  const [version, V] = useState(initial),
    [device, D] = useState('desktop'),
    [data, S] = useState(null),
    [error, E] = useState(''),
    [busy, B] = useState(false)
  const saved = useRef()
  const path = '/' + r.id + '/preview'
  useEffect(
    () => () => {
      if (saved.current)
        call(path, {
          session: saved.current.session,
          token: saved.current.token,
          stop: true,
        }).catch(() => {})
    },
    [],
  )
  async function run(action = {}, v = version, d = device) {
    if (busy) return
    E('')
    B(true)
    try {
      const resp = await call(path, {
        session: data?.session,
        token: data?.token,
        version: v,
        device: d,
        ...action,
      })
      S(resp)
      saved.current = resp
    } catch (e) {
      E(e.message)
      S(null)
    } finally {
      B(false)
    }
  }
  function begin(v, d) {
    if (busy) return
    V(v)
    D(d)
    S(null)
    run({ begin: true }, v, d)
  }
  const c = data?.target,
    box = c?.box
  return (
    <div className="canvas panel try">
      <div className="slot">
        <Device device={device} set={(x) => begin(version, x)} />
        <div className="controls">
          <Version r={r} value={version} set={(v) => begin(v, device)} preview device={device} />
          <button className="btn" disabled={busy} onClick={() => begin(version, device)}>
            <RotateCcw />
            Restart
          </button>
        </div>
      </div>
      <p>
        Try the verified controls on a fresh visit. Changes here do not affect the score. Switching
        versions restarts the route.
      </p>
      <Notice>{error || data?.restriction}</Notice>
      {!data ? (
        <button className="btn primary" disabled={busy} onClick={() => begin(version, device)}>
          {busy ? <LoaderCircle className="spin" /> : <MousePointer2 />}
          {busy ? 'Opening live page…' : 'Open live preview'}
        </button>
      ) : (
        <>
          <p className="address">{data.url}</p>
          <div className={'interactive ' + device}>
            <img src={data.image} alt="Current browser view" />
            {box && c.visible && (
              <button
                disabled={busy}
                aria-label={'Use ' + c.name}
                className="hotspot"
                style={{
                  left: (box.x / data.viewport.width) * 100 + '%',
                  top: (box.y / data.viewport.height) * 100 + '%',
                  width: (box.width / data.viewport.width) * 100 + '%',
                  height: (box.height / data.viewport.height) * 100 + '%',
                }}
                onClick={() => run()}
              />
            )}
          </div>
          <div className="slot tryActions">
            {c ? (
              <>
                <div className="controls">
                  <button
                    className="btn"
                    aria-label="Scroll up"
                    disabled={busy}
                    onClick={() => run({ scroll: -1 })}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    className="btn"
                    aria-label="Scroll down"
                    disabled={busy}
                    onClick={() => run({ scroll: 1 })}
                  >
                    <ArrowDown />
                  </button>
                </div>

                <button className="btn primary" disabled={!c.visible || busy} onClick={() => run()}>
                  {busy ? <LoaderCircle className="spin" /> : <MousePointer2 />}
                  {c.visible ? 'Use ' : 'Scroll to '}
                  {c.name}
                  {c.value ? ' · ' + c.value : ''}
                </button>
              </>
            ) : data.ok ? (
              <b className="ok">
                <Check />
                Original evidence confirmed
              </b>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
function Detail({ r, open, start, opening, error, stop }) {
  const [view, T] = useState('Overview')
  const [checked, setChecked] = useState('')
  const initial = r.winner && r.winner !== 'Original' ? r.winner : r.variants[1]?.id || 'Original'
  const [choice, C] = useState(null)
  const selected = choice || initial
  const candidate = r.variants.find((v) => v.id === selected)
  const running = r.status === 'running'
  const valid = r.variants.some((v) => v.trials.some((t) => t.pass))
  const n = r.variants.flatMap((v) => v.trials).filter((t) => t.complete && !t.invalid).length
  const saved = r.route?.evidence && r.status === 'done'
  const retrySource =
    !saved && r.source && ['retest', 'verify'].includes(r.action) ? r.source : null
  const tabs = [
    'Overview',
    ...(r.variants.length ? ['Replay'] : []),
    ...(!hosted && r.status === 'done' && valid ? ['Try it'] : []),
    'Run log',
  ]
  const winner = r.variants.find((v) => v.id === r.winner)
  return (
    <main className="workspace detail">
      <div className="bread">
        <button className="light" onClick={() => open(null)}>
          <ArrowLeft />
          Experiments
        </button>
        <small>
          {' '}
          / {date(r.created)} ·{' '}
          {r.action === 'verify'
            ? 'Current site check'
            : r.action === 'retest'
              ? 'Retest'
              : r.action === 'evolve'
                ? 'New generation'
                : hosted
                  ? 'Recorded experiment'
                  : 'Live run'}
        </small>
        {r.source && (
          <button className="light" onClick={() => open(r.source)}>
            Previous run <ArrowUpRight />
          </button>
        )}
      </div>
      <div className="titleRow">
        <div>
          <h1>{r.host}</h1>
          <p>{r.goal}</p>
        </div>
        {!running && (
          <div className="controls">
            {hosted ? (
              <>
                <button className="btn" onClick={() => setChecked(audit(r))}>
                  <RefreshCw /> Check scores
                </button>
                <a href={localLink(r.url, r.goal)} target="_blank" rel="noreferrer" className="btn">
                  Open locally <ArrowUpRight />
                </a>
              </>
            ) : (
              <>
                {saved && r.variants.length > 1 && (
                  <button
                    className="btn"
                    disabled={opening}
                    onClick={() => start({ source: r.id, action: 'retest' })}
                  >
                    <RefreshCw />
                    Retest
                  </button>
                )}
                {saved && (
                  <button
                    className="btn"
                    disabled={opening}
                    onClick={() => start({ source: r.id, action: 'verify' })}
                  >
                    Verify current site
                  </button>
                )}
                {retrySource && (
                  <button
                    className="btn"
                    disabled={opening}
                    onClick={() => start({ source: retrySource, action: r.action })}
                  >
                    Retry saved test
                  </button>
                )}
                <button
                  className="btn"
                  disabled={opening}
                  onClick={() => start({ source: r.id, action: 'evolve' })}
                >
                  <GitFork />
                  {saved ? 'Evolve again' : 'Retry with Nexus'}
                </button>
              </>
            )}
            <a
              className="btn primary"
              href={hosted ? archive(r.id) : api + '/' + r.id + '/export'}
              download
            >
              <Download />
              Export
            </a>
          </div>
        )}
      </div>
      <Notice>{error || r.issue}</Notice>
      {hosted && (
        <p className="hostNote" role="status">
          {checked ||
            'Recorded browser evidence. Check scores recalculates the verdict from saved trials. Open locally requires the Darwin runner.'}
        </p>
      )}
      {running ? (
        <Live r={r} stop={stop} />
      ) : (
        <>
          <div className="resultBar">
            <div>
              <span className="kicker">
                {r.status === 'done' ? 'OUTCOME' : r.status.toUpperCase()}
              </span>
              <strong>{r.verdict || 'No recommendation'}</strong>
            </div>
            {winner && (
              <div>
                <span className="kicker">SCORE</span>
                <strong>
                  {score(winner)} <small>/ 100</small>
                </strong>
              </div>
            )}
            <div>
              <span className="kicker">VALID TESTS</span>
              <strong>{n}</strong>
            </div>
            <div>
              <span className="kicker">NEXUS CALLS</span>
              <strong>{r.calls.length}</strong>
            </div>
          </div>
          <div className="viewTabs">
            {tabs.map((x) => (
              <button key={x} aria-pressed={view === x} onClick={() => T(x)}>
                {x}
              </button>
            ))}
          </div>
          {view === 'Overview' && (
            <Overview
              r={r}
              select={selected}
              compare={(id, show = true) => {
                C(id)
                if (show) T('Replay')
              }}
            />
          )}
          {view === 'Replay' && <Replay r={r} value={selected} set={C} />}
          {view === 'Try it' && (
            <TryView
              r={r}
              initial={
                candidate?.trials.some((t) => t.pass && t.device === 'desktop')
                  ? selected
                  : 'Original'
              }
            />
          )}
          {view === 'Run log' && (
            <div className="cols">
              <div className="canvas panel">
                <h3>
                  <Clock3 />
                  Experiment timeline
                </h3>
                <Log r={r} />
              </div>
              <div className="canvas panel">
                <h3>
                  <Layers />
                  Nexus Auto
                </h3>
                <p>
                  {r.calls.reduce((t, c) => t + (c.tokens || 0), 0).toLocaleString()} reported
                  tokens · {r.calls.length} calls
                </p>
                {r.calls.map((c, i) => (
                  <div className="change" key={i}>
                    <strong>{c.stage}</strong>
                    <span>{c.model || c.status}</span>
                    <small>
                      {c.tokens || '—'} tokens · {c.ms || '—'} ms
                    </small>
                  </div>
                ))}
                {!r.calls.length && <p>No Nexus calls in this run.</p>}
              </div>
            </div>
          )}
        </>
      )}
    </main>
  )
}
export default function Workspace() {
  const locationId = () => new URLSearchParams(location.search).get('experiment')
  const [id, I] = useState(locationId),
    [data, S] = useState(null),
    [r, R] = useState(null),
    [error, E] = useState(''),
    [opening, B] = useState(false)
  const active = r?.status === 'running' || (!id && data?.active)
  useEffect(() => {
    const pop = () => {
      E('')
      R(null)
      I(locationId())
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  useEffect(() => {
    let ok = true,
      timer
    async function refresh() {
      try {
        const [next, run] = await Promise.all([call(), id ? call('/' + id) : null])
        if (!ok) return
        S(next)
        R(run)
        if (next.active && (!id || run?.status === 'running')) timer = setTimeout(refresh, 1000)
      } catch (e) {
        if (ok) {
          E(e.message)
          if (active) timer = setTimeout(refresh, 3000)
        }
      }
    }
    refresh()
    return () => {
      ok = false
      clearTimeout(timer)
    }
  }, [id, active])
  function open(next) {
    window.history.pushState({}, '', next ? '/?experiment=' + encodeURIComponent(next) : '/')
    E('')
    R(null)
    I(next)
    window.scrollTo(0, 0)
  }
  async function start(body) {
    if (opening) return
    B(true)
    E('')
    try {
      const run = await call('', body)
      open(run.id)
      R(run)
    } catch (e) {
      E(e.message)
    } finally {
      B(false)
    }
  }
  return (
    <div className="darwin">
      <header className="mast">
        <div>
          <button className="brand" onClick={() => open(null)}>
            <Mark />
            Darwin
          </button>
          <span className="mastText">Website experiments</span>
          {data?.active && data.active !== id && (
            <button className="remote" onClick={() => open(data.active)}>
              <LoaderCircle className="spin" />
              Live run
            </button>
          )}
          <span className="connected">
            <i className={data?.nexus ? 'ready' : ''} />
            {hosted ? 'Nexus Auto · Replay' : data?.nexus ? 'Nexus Auto' : 'Local'}
          </span>
          {id ? (
            <button className="btn slim" onClick={() => open(null)}>
              <Plus />
              {hosted ? 'Experiments' : 'New experiment'}
            </button>
          ) : hosted ? (
            <a href={repo} className="local">
              GitHub ↗
            </a>
          ) : (
            <span className="local">Local</span>
          )}
        </div>
      </header>
      {id && r ? (
        <Detail
          key={id}
          r={r}
          open={open}
          start={start}
          opening={opening}
          error={error}
          stop={() => call('/' + id + '/stop', {}).catch((e) => E(e.message))}
        />
      ) : !id && data ? (
        <Home data={data} start={start} opening={opening} open={open} error={error} />
      ) : (
        <div className="workspace quiet">{error || 'Opening workspace…'}</div>
      )}
    </div>
  )
}

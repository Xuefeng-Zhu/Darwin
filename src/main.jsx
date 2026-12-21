import { GoalLab, LockedPlan, launch } from './GoalLab.jsx'
import Replay from './Replay.jsx'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Globe,
  History,
  Play,
  SquareArrowOutUpRight,
  SlidersHorizontal,
  Check,
  X,
  LoaderCircle,
  Download,
  ArrowRight,
  ChevronRight,
  FlaskConical,
  GitCompareArrows,
  Clock3,
} from 'lucide-react'
import '@fontsource-variable/geist'
import './style.css'
import './evolution.css'
import { Evolution, Failure } from './Evolution.jsx'

const ids = ['baseline', 'A', 'B', 'C', 'evolved']
const Context = React.createContext(null)
function useProject() {
  const project = React.useContext(Context)
  const labels = {
    baseline: 'Baseline',
    ...project.labels,
    evolved: project.labels.evolved || 'Evolved',
  }
  const desc = (id) => (id.length === 1 ? id + ' · ' + labels[id] : labels[id])
  const web = !!project.sourceUrl
  const source = (design, guest = false) =>
    web
      ? project.page + '?design=' + encodeURIComponent(JSON.stringify(design))
      : project.id === 'hydrogen'
        ? project.page +
          '?user=' +
          (guest ? 'guest' : 'returning') +
          '&design=' +
          encodeURIComponent(JSON.stringify(design))
        : monoSource(design, guest)
  const download = (exp, id) =>
    web
      ? save('darwin-navigation.html', exp.rows[id].snippet)
      : patch(exp.rows.baseline.design, exp.rows[id].design, project.file)
  return {
    ...project,
    labels,
    desc,
    web,
    source,
    download,
    total: Object.keys(project.scenarios).length,
  }
}
const tasks = ['Baseline', 'Generate', 'Test', 'Evolve', 'Verify']
const money = (n) => '$' + (n / 100).toFixed(2)
const seconds = (ms) => (ms / 1000).toFixed(1) + 's'
const when = (t) =>
  new Date(t).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })
const monoSource = (design, guest = false) =>
  '/mono/index.html?user=' +
  (guest ? 'guest' : 'returning') +
  '&design=' +
  encodeURIComponent(JSON.stringify(design))

function save(name, text) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 500)
}
const lines = (object, mark) =>
  JSON.stringify(object, null, 2)
    .split('\n')
    .map((l) => mark + l)
    .join('\n')
function patch(base, spec, file = 'public/mono/checkout.json') {
  const text = [
    'diff --git a/' + file + ' b/' + file,
    '--- a/' + file,
    '+++ b/' + file,
    '@@ -1,' + (Object.keys(base).length + 2) + ' +1,' + (Object.keys(spec).length + 2) + ' @@',
    lines(base, '-'),
    lines(spec, '+'),
    '',
  ].join('\n')
  save(file.includes('hydrogen') ? 'hydrogen-flow.patch' : 'mono-checkout.patch', text)
}
function Modal({ title, close, children, wide = false }) {
  const dialog = useRef()
  useEffect(() => {
    const d = dialog.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="box">
        <div className="modalTop">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Preview({ id, spec }) {
  const { desc, source, web, id: projectId } = useProject()
  const ref = useRef()
  const [scale, setScale] = useState(0.65)
  useEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      setScale(e.contentRect.width / (web ? 1280 : projectId === 'hydrogen' ? 880 : 584)),
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [web, projectId])
  return (
    <div className="preview" ref={ref}>
      <iframe
        sandbox={web ? '' : undefined}
        title={desc(id) + ' preview'}
        style={{ transform: 'scale(' + scale + ')' }}
        src={source(spec, id === 'B')}
      />
    </div>
  )
}
function Candidate({ id, spec, row, open, exp }) {
  const { labels, desc, total, scenarios } = useProject()
  if (exp?.project?.plan && !row)
    return (
      <article>
        <div className="cardtop">
          <b className="letter">{id}</b>Awaiting proposal
        </div>
        <div className="preview waiting">
          {exp.status === 'running' ? 'Measuring before design…' : 'No design generated'}
        </div>
      </article>
    )
  const check = row?.checks?.at(-1),
    running = !!row?.testing
  return (
    <article>
      <button className="cardtop" onClick={open} aria-label={'Open ' + desc(id)}>
        <b className="letter">{id}</b>
        {labels[id]}
        <SquareArrowOutUpRight size={18} />
      </button>
      {running && check ? (
        <div className="preview playframe">
          <img
            src={'/evidence/' + exp.id + '/' + id + '-' + check.id + '.jpg'}
            alt="Last completed test"
          />
          <span>
            {scenarios[check.id]} · {check.pass ? 'Passed' : 'Failed'}
          </span>
        </div>
      ) : (
        <Preview id={id} spec={spec} />
      )}
      <button className="metric" onClick={open}>
        {running ? (
          <>
            <LoaderCircle size={15} className="spin" /> Testing · {scenarios[row.testing]} (
            {row.checks.length}/{total})
          </>
        ) : (
          <>
            <span>
              Actions{' '}
              <b>
                {exp?.project?.plan && row?.stats && !row.stats.eligible
                  ? 'N/A'
                  : (row?.stats?.actions ?? '—')}
              </b>
            </span>
            <span>
              Checks <b>{row?.stats ? row.stats.passed + '/' + total : '—'}</b>
            </span>
            <span className={row?.stats?.eligible ? 'green' : 'muted'}>
              {row?.stats?.eligible ? (
                <>
                  <Check size={14} /> Pass
                </>
              ) : row?.stats ? (
                'Fail'
              ) : (
                'Ready'
              )}
            </span>
          </>
        )}
      </button>
    </article>
  )
}
function Profile({ id, spec, row, exp, base }) {
  const { desc, source, web, download } = useProject()
  const [guest, setGuest] = useState(id === 'B')
  return (
    <>
      {web ? (
        <div className="sub">Local page copy · Links open verification receipts</div>
      ) : (
        <div className="sub">
          <button onClick={() => setGuest(!guest)}>
            Try as {guest ? 'returning customer' : 'guest'}
          </button>
          <span>Demo only · No payment</span>
        </div>
      )}
      <iframe
        sandbox={web ? '' : undefined}
        className="fullview"
        title={'Interactive ' + desc(id)}
        src={source(spec, guest)}
      />
      <div className="note">
        <b>{row?.model || 'Local design'}</b>
        {row?.model && ' · ' + seconds(row.ms) + ' · ' + row.tokens.toLocaleString() + ' tokens'}
        <p>{row?.reason || 'Reference preview. Run an experiment to measure this design.'}</p>
        <div className="genes">
          {Object.entries(spec).map(([key, value]) => (
            <span key={key} className={value !== base[key] ? 'changed' : ''}>
              {key} <b>{String(value)}</b>
            </span>
          ))}
        </div>
        {row?.stats?.eligible && id !== 'baseline' && (
          <button className="action" onClick={() => download(exp, id)}>
            <Download size={16} /> {web ? 'Export HTML' : 'Export patch'}
          </button>
        )}
      </div>
    </>
  )
}
function Results({ data, exp, show }) {
  const { desc, paths, web } = useProject()
  return (
    <section className="results">
      <div className="secthead">
        <h2>Test results</h2>
        <small>Select any result to see the browser evidence</small>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Scenario</th>
              {ids.map((id) => (
                <th key={id}>
                  <button onClick={() => show({ type: 'profile', id })} disabled={!exp?.rows[id]}>
                    {desc(id)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.scenarios).map(([key, name]) => (
              <tr key={key}>
                <td>{name}</td>
                {ids.map((id) => {
                  const row = exp?.rows[id],
                    check = row?.checks?.find((c) => c.id === key)
                  return (
                    <td key={id} className={exp?.winner === id ? 'win' : ''}>
                      {check ? (
                        <button
                          aria-label={desc(id) + ' ' + name + ' evidence'}
                          className={check.pass ? 'green' : 'red'}
                          onClick={() => show({ type: 'proof', id, check })}
                        >
                          {check.pass ? <Check size={16} /> : <X size={16} />}
                          {paths.includes(key) &&
                            (check.pass || !data.plan ? check.actions : 'Failed')}
                        </button>
                      ) : row?.testing === key ? (
                        <LoaderCircle className="spin" size={15} />
                      ) : (
                        '—'
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr className="sum">
              <td>{web ? 'Navigation actions' : 'Purchase actions'}</td>
              {ids.map((id) => (
                <td className={exp?.winner === id ? 'win' : ''} key={id}>
                  {data.plan && exp?.rows[id]?.stats && !exp.rows[id].stats.eligible
                    ? 'N/A'
                    : (exp?.rows[id]?.stats?.actions ?? '—')}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <small className="explain">
        {web ? (
          'One action per click or scroll of up to 640 px. All checks must pass.'
        ) : (
          <>
            Each click or field fill counts once. The total covers the first three scenarios. All
            eight checks must pass.
          </>
        )}
      </small>
    </section>
  )
}
function Summary({ exp, open, replay }) {
  const { labels, paths, web } = useProject()
  const { rows, winner } = exp
  if (!winner) return null
  const start = rows.baseline.stats.actions,
    end = rows[winner].stats.actions
  const tied = ids.filter(
    (k) =>
      k !== winner &&
      rows[k]?.stats?.eligible &&
      rows[k].stats.actions === end &&
      (exp.goal === 'balanced' || rows[k].costs[exp.goal] === rows[winner].costs[exp.goal]),
  )
  return (
    <div className="summary">
      <div className="stamp">
        <GitCompareArrows size={22} />
      </div>
      <div className="verdict">
        <strong>
          {start === end
            ? 'No reduction'
            : Math.round((Math.abs(start - end) * 100) / start) +
              '% ' +
              (start > end ? 'fewer' : 'more') +
              (web ? ' navigation actions' : ' purchase actions')}
        </strong>
        <span>
          {start} <ArrowRight size={13} /> {end} across {paths.length}{' '}
          {web ? (paths.length === 1 ? 'link' : 'links') : 'scenarios'} · {labels[winner]}
          {tied.length ? ' tied with ' + tied.map((k) => labels[k]).join(', ') : ' wins'} ·{' '}
          {exp.mode === 'nexus'
            ? Object.values(exp.rows).some((r) => r.fallback)
              ? 'Nexus Auto + local fallback'
              : 'Nexus Auto'
            : 'Local presets'}
        </span>
      </div>
      <div className="summaryActions">
        {exp.replay && (
          <button className="smallbtn" onClick={replay}>
            <Play size={14} /> Replay
          </button>
        )}
        <button className="smallbtn" onClick={open}>
          Compare <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}
function Compare({ exp, inspect }) {
  const [exported, setExported] = useState(false)
  const { desc, paths, web, download, scenarios } = useProject()
  const { rows, winner } = exp
  return (
    <div className="note">
      <p>{rows[winner].reason}</p>
      <div className="duo">
        {['baseline', winner === 'baseline' ? (rows.evolved ? 'evolved' : 'A') : winner].map(
          (k) => (
            <div key={k}>
              <button onClick={() => inspect(k)}>
                {desc(k)} <SquareArrowOutUpRight size={15} />
              </button>
              <Preview id={k} spec={rows[k].design} />
              {paths.map((key) => (
                <p className="path" key={key}>
                  {web || exp.project?.id === 'hydrogen' ? scenarios[key] : key}{' '}
                  <b>{rows[k].costs[key]} actions</b>
                </p>
              ))}
            </div>
          ),
        )}
      </div>
      <p>
        {web
          ? 'One action per scroll or click on the static copy.'
          : 'One action per click or field filled.'}{' '}
        Ties favor the unchanged baseline, then the evolved design. These counts measure scripted
        interactions only.
      </p>
      <div className="buttons">
        {winner !== 'baseline' && (
          <button
            className="action"
            onClick={() => {
              download(exp, winner)
              setExported(true)
            }}
          >
            <Download size={16} /> {web ? 'Export HTML' : 'Export patch'}
          </button>
        )}
        <button
          className="smallbtn"
          onClick={() => save('darwin-report.json', JSON.stringify(exp, null, 2))}
        >
          Download JSON
        </button>
        {exported && (
          <b className="green" role="status">
            ✓{' '}
            {web
              ? 'darwin-navigation.html'
              : exp.project?.id === 'hydrogen'
                ? 'hydrogen-flow.patch'
                : 'mono-checkout.patch'}{' '}
            exported
          </b>
        )}
      </div>
    </div>
  )
}
function App() {
  const [data, setData] = useState(),
    [archived, setArchived] = useState(),
    [modal, show] = useState(),
    [error, setError] = useState(''),
    [mode, setMode] = useState('offline'),
    [goal, setGoal] = useState('balanced'),
    [sending, send] = useState(false)
  const [fresh, setFresh] = useState(new URLSearchParams(location.search).has('new'))
  const [home, setHome] = useState(
    !new URLSearchParams(location.search).has('new') &&
      !new URLSearchParams(location.search).has('run'),
  )
  const [manual, setManual] = useState(false)
  const [address, setAddress] = useState(''),
    [reading, setReading] = useState(false),
    [targets, setTargets] = useState([]),
    [filter, setFilter] = useState('')
  async function analyze(e) {
    e.preventDefault()
    setReading(true)
    setError('')
    try {
      const res = await fetch('/api/import?url=' + encodeURIComponent(address.trim()), {
        method: 'POST',
        headers: { 'x-darwin': 'run' },
      })
      const site = await res.json()
      if (!res.ok) throw Error(site.error)
      setTargets([])
      setFilter('')
      setGoal('balanced')
      show({ type: 'targets', site })
    } catch (e) {
      setError(e.message)
    } finally {
      setReading(false)
    }
  }
  async function load() {
    const res = await fetch('/api/state')
    if (!res.ok) throw Error('Cannot load the local experiment server.')
    const next = await res.json()
    setData(next)
    setError('')
    return next
  }
  useEffect(() => {
    const runId = new URLSearchParams(location.search).get('run')
    load()
      .then(async (next) => {
        if (!runId && next.current?.status === 'running') setHome(false)
        if (runId && next.current?.id !== runId) await openRun({ id: runId }, next)
      })
      .catch((e) => setError(e.message))
  }, [])
  const busy = data?.current?.status === 'running'
  useEffect(() => {
    if (!busy) return
    const t = setInterval(() => load().catch((e) => setError(e.message)), 550)
    return () => clearInterval(t)
  }, [busy])
  const landing = home && !busy && !archived
  async function openRun(h, next = data) {
    try {
      const past =
        h.id === next.current?.id
          ? null
          : await fetch('/api/history/' + encodeURIComponent(h.id)).then((r) => r.json())
      if (!past && h.id !== next.current?.id) throw Error('This saved experiment is unavailable.')
      setFresh(false)
      setArchived(past)
      setHome(false)
      setGoal('balanced')
      setError('')
      show()
      history.replaceState(null, '', '/?run=' + h.id)
    } catch (e) {
      setHome(true)
      setError(e.message)
    }
  }
  function started(run) {
    setData((prev) => ({ ...prev, current: run }))
    setArchived()
    setHome(false)
    setGoal('balanced')
    setFresh(false)
    setError('')
    show()
    history.replaceState(null, '', '/?run=' + run.id)
    window.scrollTo(0, 0)
  }
  async function rerun() {
    send(true)
    try {
      started(await launch(project.plan))
    } catch (e) {
      setError(e.message)
    } finally {
      send(false)
    }
  }
  const start = async () => {
    const config = modal.site
      ? { project: modal.site.id, targets: targets.join(','), goal: 'balanced' }
      : modal.mono
        ? { project: 'mono', goal }
        : {
            project: project.id,
            targets: project.paths.join(','),
            goal: project.sourceUrl ? 'balanced' : goal,
          }
    send(true)
    show()

    setError('')
    try {
      const res = await fetch('/api/run?' + new URLSearchParams({ ...config, mode }), {
        method: 'POST',
        headers: { 'x-darwin': 'run' },
      })
      if (!res.ok) throw Error((await res.json()).error)
      started(await res.json())
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      send(false)
    }
  }
  if (!data) return <div className="loading">{error || 'Opening Darwin…'}</div>
  const exp = archived || ((!fresh || busy) && data.current?.project ? data.current : null),
    rows = exp?.rows || {}
  let project =
    exp?.project ||
    (exp
      ? {
          ...data.mono,
          version: 1,
          title: 'Mono checkout',
          labels: { ...data.mono.labels, A: 'One page' },
        }
      : data.hydrogen)
  if (project.plan) {
    const repeat = exp.parents?.find(
      (k) => JSON.stringify(rows[k]?.design) === JSON.stringify(rows.evolved?.design),
    )
    project = {
      ...project,
      labels: { ...project.labels, ...(repeat ? { evolved: 'Retest of ' + repeat } : {}) },
    }
  }
  const evolution = project.version === 2
  const web = !!project.sourceUrl,
    setup = modal?.mono ? data.mono : project
  const labels = {
    baseline: 'Baseline',
    ...project.labels,
    evolved: project.labels.evolved || 'Evolved',
  }
  const desc = (k) => (k.length === 1 ? k + ' · ' + labels[k] : labels[k])
  const close = () => show(),
    id = modal?.id,
    check = modal?.check
  const inspect = (id) => show({ type: 'profile', id })
  const lookup = (id) => rows[id]?.design || project.presets[id] || project.base
  const snow = project.id === 'hydrogen'
  const options = mode === 'nexus' && !data.nexus
  return (
    <Context.Provider value={project}>
      <div className={landing ? 'goalHome' : web ? 'web' : snow ? 'checkout snow' : 'checkout'}>
        <header className="top">
          <div className="frame bar">
            <img src="/darwin.svg" alt="" />
            <strong>Darwin</strong><a href="/" style={{color:"#076441",fontSize:"14px"}}>Live workspace</a>
            <span className="title">
              {landing ? 'Website lab' : snow ? 'Shopify Hydrogen' : 'Experiment lab'}
            </span>
            {!landing && (
              <button
                className="smallbtn newGoal"
                disabled={busy}
                onClick={() => {
                  setHome(true)
                  setArchived()
                  setError('')
                  setManual(false)
                  setAddress('')
                  location.assign('/')
                }}
              >
                <Globe size={16} />
                New experiment
              </button>
            )}
            <span className="connection">
              <i className={data.nexus ? 'on' : ''} /> {data.nexus ? 'Nexus Auto' : 'Offline'}
            </span>
            <button className="smallbtn" onClick={() => show({ type: 'history' })}>
              <History size={18} />
              History
            </button>
          </div>
        </header>
        <main className="frame">
          {landing ? (
            <GoalLab
              data={data}
              openHistory={() => show({ type: 'history' })}
              openRun={openRun}
              started={started}
              manual={manual || !data.nexus}
              setManual={setManual}
              address={address}
              setAddress={setAddress}
              analyze={analyze}
              error={error}
              reading={reading}
            />
          ) : (
            <>
              <div className="hero">
                <div>
                  <h1>{project.title}</h1>
                  <p>
                    {project.plan
                      ? project.plan.tasks.map((t) => t.intent).join(' · ')
                      : project.subtitle}
                  </p>
                </div>
                <div className="buttons">
                  <button
                    className="icon"
                    aria-label="Experiment settings"
                    onClick={() => show({ type: 'details' })}
                  >
                    <SlidersHorizontal size={20} />
                  </button>
                  <button
                    className="action"
                    disabled={busy || sending}
                    onClick={project.plan ? rerun : () => show({ type: 'settings' })}
                  >
                    {busy ? (
                      <LoaderCircle className="spin" size={18} />
                    ) : (
                      <Play size={17} fill="currentColor" />
                    )}
                    {busy ? 'Running…' : project.plan ? 'Rerun locked tests' : 'Run experiment'}
                  </button>
                </div>
              </div>
              {project.plan && <LockedPlan project={project} save={save} exp={exp} />}
              <nav>
                {tasks.map((label, index) => (
                  <React.Fragment key={label}>
                    {index > 0 && <i />}
                    <span
                      className={
                        (exp?.phase ?? 0) === index
                          ? 'active'
                          : (exp?.phase ?? 0) > index
                            ? 'complete'
                            : ''
                      }
                    >
                      <b>
                        {exp?.phase > index || exp?.status === 'done' ? (
                          <Check size={16} />
                        ) : (
                          index + 1
                        )}
                      </b>
                      {label}
                    </span>
                  </React.Fragment>
                ))}
              </nav>
              {archived && (
                <div className="archive">
                  Viewing {when(archived.started)}{' '}
                  <button onClick={() => openRun(data.current)}>Back to latest</button>
                </div>
              )}
              {(error || exp?.error) && <p role="alert">{error || exp.error}</p>}
              {evolution ? (
                <Evolution
                  exp={exp}
                  project={project}
                  show={show}
                  inspect={inspect}
                  preview={(id, spec) => <Preview id={id} spec={spec} />}
                />
              ) : (
                <div className="candidates">
                  {['A', 'B', 'C'].map((k) => (
                    <Candidate
                      key={k}
                      exp={exp}
                      id={k}
                      row={rows[k]}
                      spec={lookup(k)}
                      open={() => inspect(k)}
                    />
                  ))}
                </div>
              )}
              {exp?.winner && (
                <Summary
                  exp={exp}
                  replay={() => show({ type: 'replay' })}
                  open={() => show({ type: 'compare' })}
                />
              )}
              {exp?.status === 'running' && (
                <div className="logline">
                  <LoaderCircle size={17} className="spin" />
                  {evolution && exp.phase === 0 && rows.baseline?.testing
                    ? 'Baseline · ' +
                      project.scenarios[rows.baseline.testing] +
                      (rows.baseline.progress?.id === rows.baseline.testing
                        ? ' · ' + rows.baseline.progress.action
                        : '')
                    : evolution && exp.phase === 4 && rows.evolved?.testing
                      ? 'Retesting · ' +
                        project.scenarios[rows.evolved.testing] +
                        (rows.evolved.progress?.id === rows.evolved.testing
                          ? ' · ' + rows.evolved.progress.action
                          : '')
                      : exp.events.at(-1)?.message || 'Preparing experiment'}
                  <span>
                    {Object.values(rows).reduce((n, row) => n + (row.checks?.length || 0), 0)} /{' '}
                    {Object.keys(project.scenarios).length * 5} checks
                  </span>
                </div>
              )}
              {project.plan && exp?.parents && (
                <div className="lineage">
                  <b>
                    {exp.parents.length
                      ? 'Passed all checks · ' + exp.parents.join(' + ')
                      : 'Original retained'}
                  </b>
                  {['A', 'B', 'C']
                    .filter((id) => rows[id]?.rejected)
                    .map((id) => (
                      <p key={id}>
                        {id} eliminated · {project.scenarios[rows[id].rejected.check]} ·{' '}
                        {rows[id].rejected.issue}
                      </p>
                    ))}
                  {rows.evolved && (
                    <p>
                      {labels.evolved.startsWith('Retest')
                        ? labels.evolved + ' · Same layout, tone and links.'
                        : 'Nexus proposal · ' + rows.evolved.reason}
                    </p>
                  )}
                </div>
              )}
              <Results data={project} exp={exp} show={show} />
              {exp && (
                <details>
                  <summary>
                    Run log ·{' '}
                    {exp.mode === 'nexus'
                      ? Object.values(exp.rows).some((r) => r.fallback)
                        ? 'Nexus Auto + local fallback'
                        : 'Nexus Auto'
                      : 'Local presets'}{' '}
                    · {when(exp.started)}
                  </summary>
                  <p>{project.goals[exp.goal]}</p>
                  {exp.events.map((e, i) => (
                    <p key={i}>
                      <code>{seconds(e.ms)}</code> {e.message}
                    </p>
                  ))}
                </details>
              )}
              <footer>
                {project.footer}{' '}
                <button
                  className="example"
                  disabled={busy}
                  onClick={() => {
                    setGoal('balanced')
                    show({ type: 'settings', mono: true })
                  }}
                >
                  Mono checkout lab
                </button>
              </footer>
            </>
          )}
        </main>
        {modal?.type === 'targets' && (
          <Modal title="Choose destination links" close={close}>
            <div className="note setup">
              <p>
                <b>{new URL(modal.site.url).hostname}</b> · {modal.site.links.length} visible links
                <br />
                Choose up to three destinations on this read-only copy.
              </p>
              <input
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter links"
                aria-label="Filter links"
              />
              <div className="targetList">
                {modal.site.links
                  .filter((l) => l.name.toLowerCase().includes(filter.toLowerCase()))
                  .map((l) => {
                    const checked = targets.includes(l.id)
                    return (
                      <button
                        key={l.id}
                        disabled={!checked && targets.length === 3}
                        aria-pressed={checked}
                        title={l.url}
                        onClick={() =>
                          setTargets(
                            checked ? targets.filter((t) => t !== l.id) : [...targets, l.id],
                          )
                        }
                      >
                        <i>{checked && <Check size={14} />}</i>
                        {l.name}
                        <small>{l.y} px</small>
                      </button>
                    )
                  })}
              </div>
              <div className="picks">
                {targets.map((t) => (
                  <button key={t} onClick={() => setTargets(targets.filter((k) => k !== t))}>
                    {modal.site.links.find((l) => l.id === t).name}
                    <X size={12} />
                  </button>
                ))}
              </div>
              <button
                className="action"
                disabled={!targets.length}
                onClick={() => show({ ...modal, type: 'settings' })}
              >
                Continue · {targets.length} selected <ArrowRight size={17} />
              </button>
            </div>
          </Modal>
        )}
        {modal?.type === 'settings' && (
          <Modal title="Run experiment" close={close}>
            <div className="note setup">
              <p>
                Run{' '}
                {modal.site ? (targets.length + 2) * 5 : Object.keys(setup.scenarios).length * 5}{' '}
                browser checks on{' '}
                <b>{modal.site ? new URL(modal.site.url).hostname : setup.title}</b>. Choose how
                Darwin creates and combines three designs.
              </p>
              {!modal.site && setup.id === 'hydrogen' && (
                <div className="stress">
                  <b>Target · 158 cm at $600.00</b>
                  <p>
                    Quick buy skips size selection as a stress test. Only verified designs can pass
                    on traits. All carts and orders in this lab are local simulations.
                  </p>
                </div>
              )}
              {!modal.site && setup.id === 'mono' && (
                <div className="stress">
                  <b>Stress test · Minimal checkout</b>
                  <p>
                    One design drops the promo field. Each variant must still apply MONO10 and pass
                    all eight checks to qualify. Orders are simulated.
                  </p>
                </div>
              )}
              <label>
                Generation
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="offline">Local presets · No API calls</option>
                  <option value="nexus" disabled={!data.nexus}>
                    Nexus Auto · {data.nexus ? 'Live · No local run cap' : 'Key required'}
                  </option>
                </select>
              </label>
              {modal.site || setup.sourceUrl ? (
                <p>Minimize scrolls and clicks. Keep original links and check mobile layout.</p>
              ) : (
                <label>
                  Objective
                  <select value={goal} onChange={(e) => setGoal(e.target.value)}>
                    {Object.entries(setup.goals).map(([id]) => (
                      <option key={id} value={id}>
                        {
                          {
                            balanced: 'Fewest total actions',
                            guest: 'Guest first',
                            returning: 'Returning customer first',
                          }[id]
                        }
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p>
                {!modal.site && !setup.sourceUrl && setup.goals[goal]}{' '}
                {mode === 'nexus'
                  ? 'Up to four requests per run use your Fireworks allowance. No local run cap. Page content stays local.'
                  : 'Uses fixed designs and a local combination rule.'}
              </p>
              <button className="action" disabled={busy || options || sending} onClick={start}>
                <FlaskConical size={18} /> Start {mode === 'nexus' ? 'Nexus' : 'local'} run
              </button>
            </div>
          </Modal>
        )}
        {modal?.type === 'details' && (
          <Modal title="Experiment settings" close={close}>
            <div className="note">
              <b>{project.title}</b>
              <p>{project.details}</p>
              <b>Scoring</b>
              <p>
                Pass every check, then minimize actions. Tied scores favor the baseline, then the
                evolved design, then alphabetical order.
              </p>
              <b>Generation</b>
              <p>
                {project.plan
                  ? 'A rerun measures the saved snapshot against the same tasks. Nexus proposes three designs, then combines traits from passing parents. Every task must be at least as fast as the original. A rerun uses up to four model requests.'
                  : 'Choose Nexus Auto or local presets to run without an API key. Each live run uses up to four requests. Fireworks account limits apply.'}
              </p>
              <button
                className="action"
                disabled={busy || sending}
                onClick={project.plan ? rerun : () => show({ type: 'settings' })}
              >
                {project.plan ? 'Rerun locked tests' : 'Configure run'} <ChevronRight size={16} />
              </button>
            </div>
          </Modal>
        )}
        {modal?.type === 'history' && (
          <Modal title="Experiment history" close={close}>
            <div className="note">
              {!data.history.length && 'No runs yet.'}
              {data.history.map((h) => (
                <button className="history" key={h.id} onClick={() => openRun(h)}>
                  <Clock3 size={18} />
                  <span>
                    {h.title} · {when(h.started)}
                    <small>
                      {h.mode === 'nexus' ? 'Nexus Auto' : 'Local presets'} · {h.status} ·{' '}
                      {h.objective || h.goal}
                    </small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </Modal>
        )}
        {modal?.type === 'profile' && (
          <Modal title={desc(id)} close={close} wide>
            <Profile id={id} spec={lookup(id)} row={rows[id]} exp={exp} base={project.base} />
          </Modal>
        )}
        {modal?.type === 'replay' && (
          <Modal
            title={evolution ? 'Checkout replay · simulated orders' : 'Side-by-side replay'}
            close={close}
            wide
          >
            <Replay exp={exp} project={project} scenarios={project.scenarios} labels={labels} />
          </Modal>
        )}
        {modal?.type === 'compare' && (
          <Modal title="Baseline vs. selected design" close={close} wide>
            <Compare exp={exp} inspect={inspect} />
          </Modal>
        )}
        {modal?.type === 'proof' && (
          <Modal
            title={desc(id) + ' · ' + project.scenarios[check.id]}
            close={close}
            wide={evolution && !check.pass}
          >
            {evolution && !check.pass ? (
              <Failure exp={exp} id={id} check={check} />
            ) : (
              <>
                <div className="note">
                  <b className={check.pass ? 'green' : 'red'}>{check.pass ? 'Passed' : 'Failed'}</b>{' '}
                  ·{' '}
                  {web ? (
                    check.destination || project.title
                  ) : (
                    <>
                      {check.orders} order(s) {check.cents ? '· ' + money(check.cents) : ''}
                    </>
                  )}
                  <p>{check.issue || check.trail.join(' → ')}</p>
                  {check.retried && <p>Retried after {check.retried}</p>}
                  <img
                    className="proof"
                    alt="Screenshot from the automated browser test"
                    src={'/evidence/' + exp.id + '/' + id + '-' + check.id + '.jpg'}
                  />
                </div>
              </>
            )}
          </Modal>
        )}
      </div>
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)

import Replay from './Replay.jsx'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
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

const ids = ['baseline', 'A', 'B', 'C', 'evolved']
const labels = {
  baseline: 'Baseline',
  A: 'One page',
  B: 'Guided',
  C: 'Express',
  evolved: 'Evolved',
}
const tasks = ['Baseline', 'Generate', 'Test', 'Evolve', 'Verify']
const paths = ['guest', 'returning', 'coupon']
const desc = (id) => (id.length === 1 ? id + ' · ' + labels[id] : labels[id])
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
const source = (design, guest = false) =>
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
function patch(base, spec) {
  const file = 'public/mono/checkout.json'
  const text = [
    'diff --git a/' + file + ' b/' + file,
    '--- a/' + file,
    '+++ b/' + file,
    '@@ -1,8 +1,8 @@',
    lines(base, '-'),
    lines(spec, '+'),
    '',
  ].join('\n')
  save('mono-checkout.patch', text)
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
  const ref = useRef()
  const [scale, setScale] = useState(0.65)
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setScale(e.contentRect.width / 584))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return (
    <div className="preview" ref={ref}>
      <iframe
        title={desc(id) + ' checkout preview'}
        style={{ transform: 'scale(' + scale + ')' }}
        src={source(spec, id === 'B')}
      />
    </div>
  )
}
function Candidate({ id, spec, row, open, exp }) {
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
            {check.id} · {check.pass ? 'Passed' : 'Failed'}
          </span>
        </div>
      ) : (
        <Preview id={id} spec={spec} />
      )}
      <button className="metric" onClick={open}>
        {running ? (
          <>
            <LoaderCircle size={15} className="spin" /> Testing · {row.testing} ({row.checks.length}
            /8)
          </>
        ) : (
          <>
            <span>
              Actions <b>{row?.stats?.actions ?? '—'}</b>
            </span>
            <span>
              Checks <b>{row?.stats ? row.stats.passed + '/8' : '—'}</b>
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
  const [guest, setGuest] = useState(id === 'B')
  return (
    <>
      <div className="sub">
        <button onClick={() => setGuest(!guest)}>
          Try as {guest ? 'returning customer' : 'guest'}
        </button>
        <span>Demo only · No payment</span>
      </div>
      <iframe className="fullview" title={'Interactive ' + desc(id)} src={source(spec, guest)} />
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
          <button className="action" onClick={() => patch(exp.rows.baseline.design, spec)}>
            <Download size={16} /> Export patch
          </button>
        )}
      </div>
    </>
  )
}
function Results({ data, exp, show }) {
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
                          {paths.includes(key) && check.actions}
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
              <td>Purchase actions</td>
              {ids.map((id) => (
                <td className={exp?.winner === id ? 'win' : ''} key={id}>
                  {exp?.rows[id]?.stats?.actions ?? '—'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <small className="explain">
        Each click or field fill counts once. The total covers the first three scenarios. All eight
        checks must pass.
      </small>
    </section>
  )
}
function Summary({ exp, open, replay }) {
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
              ' purchase actions'}
        </strong>
        <span>
          {start} <ArrowRight size={13} /> {end} in three scenarios · {labels[winner]}
          {tied.length ? ' tied with ' + tied.map((k) => labels[k]).join(', ') : ' wins'} ·{' '}
          {exp.mode === 'nexus' ? 'Nexus Auto' : 'Local presets'}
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
  const { rows, winner } = exp
  return (
    <div className="note">
      <p>{rows[winner].reason}</p>
      <div className="duo">
        {['baseline', winner === 'baseline' ? 'evolved' : winner].map((k) => (
          <div key={k}>
            <button onClick={() => inspect(k)}>
              {desc(k)} <SquareArrowOutUpRight size={15} />
            </button>
            <Preview id={k} spec={rows[k].design} />
            {paths.map((key) => (
              <p className="path" key={key}>
                {key} <b>{rows[k].costs[key]} actions</b>
              </p>
            ))}
          </div>
        ))}
      </div>
      <p>
        One action per click or field filled. Ties favor the unchanged baseline, then the evolved
        design. This measures scripted interactions, not conversion.
      </p>
      <div className="buttons">
        {winner !== 'baseline' && (
          <button
            className="action"
            onClick={() => patch(rows.baseline.design, rows[winner].design)}
          >
            <Download size={16} /> Export patch
          </button>
        )}
        <button
          className="smallbtn"
          onClick={() => save('darwin-report.json', JSON.stringify(exp, null, 2))}
        >
          Download JSON
        </button>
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
  async function load() {
    const res = await fetch('/api/state')
    if (!res.ok) throw Error('Cannot load the local experiment server.')
    const next = await res.json()
    setData(next)
    setError('')
  }
  useEffect(() => {
    load().catch((e) => setError(e.message))
  }, [])
  const busy = data?.current?.status === 'running'
  useEffect(() => {
    if (!busy) return
    const t = setInterval(() => load().catch((e) => setError(e.message)), 550)
    return () => clearInterval(t)
  }, [busy])
  const start = async () => {
    send(true)
    show()
    setArchived()
    setError('')
    try {
      const res = await fetch('/api/run?mode=' + mode + '&goal=' + goal, {
        method: 'POST',
        headers: { 'x-darwin': 'run' },
      })
      if (!res.ok) throw Error((await res.json()).error)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      send(false)
    }
  }
  if (!data) return <div className="loading">{error || 'Opening Darwin…'}</div>
  const exp = archived || data.current,
    rows = exp?.rows || {}
  const close = () => show(),
    id = modal?.id,
    check = modal?.check
  const inspect = (id) => show({ type: 'profile', id })
  const lookup = (id) => rows[id]?.design || data.presets[id] || data.base
  const options = mode === 'nexus' && (!data.nexus || !data.remaining)
  return (
    <>
      <header className="top">
        <div className="frame bar">
          <img src="/darwin.svg" alt="" />
          <strong>Darwin</strong>
          <span className="title">Checkout lab</span>
          <button className="connection" onClick={() => show({ type: 'settings' })}>
            <i className={data.nexus ? 'on' : ''} />
            {data.nexus ? 'Nexus Auto' : 'Offline'}
          </button>
          <button className="smallbtn" onClick={() => show({ type: 'history' })}>
            <History size={18} />
            History
          </button>
        </div>
      </header>
      <main className="frame">
        <div className="hero">
          <div>
            <h1>Checkout evolution</h1>
            <p>Reduce checkout steps without breaking the order.</p>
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
              onClick={() => show({ type: 'settings' })}
            >
              {busy ? (
                <LoaderCircle className="spin" size={18} />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
              {busy ? 'Running…' : 'Run experiment'}
            </button>
          </div>
        </div>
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
                  {exp?.phase > index || exp?.status === 'done' ? <Check size={16} /> : index + 1}
                </b>
                {label}
              </span>
            </React.Fragment>
          ))}
        </nav>
        {archived && (
          <div className="archive">
            Viewing {when(archived.started)}{' '}
            <button onClick={() => setArchived()}>Back to latest</button>
          </div>
        )}
        {(error || exp?.error) && <p role="alert">{error || exp.error}</p>}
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
            {exp.events.at(-1)?.message || 'Preparing experiment'}
            <span>
              {Object.values(rows).reduce((n, row) => n + (row.checks?.length || 0), 0)} / 40 checks
            </span>
          </div>
        )}
        <Results data={data} exp={exp} show={show} />
        {exp && (
          <details>
            <summary>
              Run log · {exp.mode === 'nexus' ? 'Nexus Auto' : 'Local presets'} ·{' '}
              {when(exp.started)}
            </summary>
            <p>{data.goals[exp.goal]}</p>
            {exp.events.map((e, i) => (
              <p key={i}>
                <code>{seconds(e.ms)}</code> {e.message}
              </p>
            ))}
          </details>
        )}
        <footer>
          Mono demo store · Simulated orders only · No payments. Try MONO10 for 10% off.
        </footer>
      </main>
      {modal?.type === 'settings' && (
        <Modal title="Run experiment" close={close}>
          <div className="note setup">
            <p>
              Run 40 browser checks on the Mono checkout. Choose how Darwin creates and combines
              three designs.
            </p>
            <label>
              Generation
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="offline">Local presets · No API calls</option>
                <option value="nexus" disabled={!data.nexus || !data.remaining}>
                  Nexus Auto · {data.nexus ? data.remaining + ' runs left' : 'Key required'}
                </option>
              </select>
            </label>
            <label>
              Objective
              <select value={goal} onChange={(e) => setGoal(e.target.value)}>
                {Object.entries(data.goals).map(([id]) => (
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
            <p>
              {data.goals[goal]}{' '}
              {mode === 'nexus'
                ? 'Four model requests use your Nexus account. Only design settings and test metrics are sent.'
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
            <b>Mono · Studio Headphones</b>
            <p>
              Every design uses the same $149 cart, demo card, address book and order logic. MONO10
              takes 10% off.
            </p>
            <b>Scoring</b>
            <p>
              Pass all eight scenarios, then minimize the number of clicks and fills. Tied scores
              favor the baseline, then the evolved design, then alphabetical order.
            </p>
            <b>Generation</b>
            <p>
              Choose Nexus Auto to generate checkout settings from a fixed set of controls, or local
              presets to run without an API key. Each new live run makes four model requests.
            </p>
            <button className="action" onClick={() => show({ type: 'settings' })}>
              Configure run <ChevronRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      {modal?.type === 'history' && (
        <Modal title="Experiment history" close={close}>
          <div className="note">
            {!data.history.length && 'No runs yet.'}
            {data.history.map((h) => (
              <button
                className="history"
                key={h.id}
                onClick={async () => {
                  setArchived(
                    h.id === data.current.id
                      ? null
                      : await (await fetch('/api/history/' + h.id)).json(),
                  )
                  close()
                }}
              >
                <Clock3 size={18} />
                <span>
                  {when(h.started)}
                  <small>
                    {h.mode === 'nexus' ? 'Nexus Auto' : 'Local presets'} · {h.status} · {h.goal}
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
          <Profile id={id} spec={lookup(id)} row={rows[id]} exp={exp} base={data.base} />
        </Modal>
      )}
      {modal?.type === 'replay' && (
        <Modal title="Side-by-side replay" close={close} wide>
          <Replay exp={exp} scenarios={data.scenarios} labels={labels} />
        </Modal>
      )}
      {modal?.type === 'compare' && (
        <Modal title="Baseline vs. selected checkout" close={close} wide>
          <Compare exp={exp} inspect={inspect} />
        </Modal>
      )}
      {modal?.type === 'proof' && (
        <Modal title={desc(id) + ' · ' + data.scenarios[check.id]} close={close}>
          <div className="note">
            <b className={check.pass ? 'green' : 'red'}>{check.pass ? 'Passed' : 'Failed'}</b> ·{' '}
            {check.orders} order(s) {check.cents ? '· ' + money(check.cents) : ''}
            <p>{check.issue || check.trail.join(' → ')}</p>
            <img
              className="proof"
              alt="Screenshot from the automated browser test"
              src={'/evidence/' + exp.id + '/' + id + '-' + check.id + '.jpg'}
            />
          </div>
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)

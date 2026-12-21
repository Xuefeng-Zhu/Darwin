import React from 'react'
import {
  Check,
  X,
  ArrowUpRight,
  GitMerge,
  LoaderCircle,
  ChevronRight,
  CircleAlert,
  ReceiptText,
} from 'lucide-react'
const branches = ['A', 'B', 'C']
const amounts = (cents) => (cents == null ? '—' : '$' + (cents / 100).toFixed(2))
const evidence = (exp, id, suffix) => '/evidence/' + exp.id + '/' + id + '-' + suffix + '.jpg'
const coupon = (row) => row?.checks?.find((c) => c.id === 'coupon')
const describe = {
  picker: { buttons: 'Size buttons', menu: 'Size menu', default: 'Default size' },
  route: { bag: 'Open bag', drawer: 'Cart drawer', direct: 'Buy now' },
  layout: { single: 'One page', guided: 'Guided steps' },
  name: { full: 'Full name', split: 'Split name' },
  address: {
    saved: 'Saved address',
    manual: 'Manual address',
    card: 'Saved address',
    prefill: 'Prefilled address',
    button: 'Use saved',
  },
  promo: { none: 'No promo field', visible: 'Visible promo', hidden: 'Hidden promo' },
  review: { false: 'Direct submit', true: 'Review step' },
}
function Checks({ row, project }) {
  return (
    <div className="segments">
      {Object.entries(project.scenarios).map(([key, label]) => {
        const result = row?.checks?.find((c) => c.id === key)
        return (
          <i
            key={key}
            title={label}
            className={
              result ? (result.pass ? 'yes' : 'no') : row?.testing === key ? 'pending' : ''
            }
          />
        )
      })}
    </div>
  )
}
function Live({ exp, id, row, project }) {
  const f = row?.progress
  const target = f && row.testing === f.id ? f.id + '-' + f.step : row.checks?.at(-1)?.id
  if (!target)
    return (
      <div className="loadingpane">
        <LoaderCircle className="spin" /> Opening browser
      </div>
    )
  return (
    <>
      <img src={evidence(exp, id, target)} alt={project.scenarios[row.testing]} />
      <small>
        {project.scenarios[row.testing === f?.id ? row.testing : row.checks.at(-1).id]}
        {row.testing === f?.id ? ' · ' + f.action : ''}
      </small>
    </>
  )
}
export function Evolution({ exp, project, show, inspect, preview }) {
  const snow = project.id === 'hydrogen'
  const rows = exp?.rows || {},
    base = rows.baseline,
    child = rows.evolved,
    live = exp?.status === 'running'
  const active = exp?.parents || []
  const parents = active.join(' + ')
  const verified = child?.stats?.eligible
  const inherited = Object.keys(describe).filter((k) => exp?.inheritance?.[k]?.length)
  return (
    <section className="evolution">
      <div className="trunk">
        <button onClick={() => inspect('baseline')} className="trunkTitle">
          <img src={snow ? '/hydrogen/board.jpg' : '/mono/headphones.webp'} alt="" />
          <span>
            <b>{snow ? 'The Hydrogen Snowboard' : 'Mono Studio Headphones'}</b>
            <small>
              {snow ? 'hydrogen.shop · Test storefront' : '$149.00 · Simulated checkout'}
            </small>
          </span>
        </button>
        <div className="rule">
          <ReceiptText size={18} />
          {snow ? (
            <>
              158 cm <span>must total</span> <b>$600.00</b>
            </>
          ) : (
            <>
              MONO10 <span>must total</span> <b>$134.10</b>
            </>
          )}
        </div>
        <div className="baseStats">
          <small>Baseline</small>
          <strong>
            {base?.stats
              ? base.stats.actions + ' actions'
              : base?.testing
                ? project.scenarios[base.testing]
                : 'Original checkout'}
          </strong>
          {base?.stats && <span>{base.stats.passed}/8 checks</span>}
        </div>
      </div>
      <div className="splitter" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="branches">
        {branches.map((id) => {
          const row = rows[id],
            failed = row?.checks?.find((c) => !c.pass),
            checking = !!row?.testing
          const state = failed ? 'out' : row?.stats?.eligible ? 'in' : checking ? 'testing' : ''
          const spec = row?.design || project.presets[id]
          const status = failed
            ? 'Eliminated'
            : state === 'in'
              ? 'Survived'
              : checking
                ? 'Testing'
                : row
                  ? 'Ready'
                  : live
                    ? 'Waiting'
                    : 'Preview'
          return (
            <article key={id} className={'branch ' + state}>
              <button className="branchTitle" onClick={() => inspect(id)}>
                <b>{id}</b>
                {project.labels[id]}
                <ArrowUpRight size={16} />
                <span>
                  {failed ? (
                    <X size={15} />
                  ) : state === 'in' ? (
                    <Check size={15} />
                  ) : checking ? (
                    <LoaderCircle className="spin" size={14} />
                  ) : null}
                  {status}
                </span>
              </button>
              <div className="mini">
                {checking ? <Live {...{ exp, id, row, project }} /> : preview(id, spec)}
              </div>
              <div className="branchFoot">
                <div className="counts">
                  <strong>
                    {row?.stats?.actions ?? '—'} <small>actions</small>
                  </strong>
                  <span>{row?.checks?.filter((c) => c.pass).length || 0}/8 checks</span>
                </div>
                <Checks row={row} project={project} />
                {failed ? (
                  <button
                    className="loss"
                    onClick={() => show({ type: 'proof', id, check: failed })}
                  >
                    <CircleAlert size={16} />
                    {snow && failed.size
                      ? failed.size + ' · ' + amounts(failed.cents)
                      : failed.id === 'coupon' && failed.cents
                        ? 'MONO10 · ' + amounts(failed.cents)
                        : 'Check failed'}
                    <span>
                      Details <ChevronRight size={14} />
                    </span>
                  </button>
                ) : (
                  <div className="features">
                    {id === 'A' ? 'Stress test · ' : ''}
                    {snow ? describe.picker[spec.picker] : describe.promo[spec.promo]} ·{' '}
                    {snow
                      ? describe.route[spec.route]
                      : describe[id === 'C' ? 'address' : 'name'][
                          id === 'C' ? spec.address : spec.name
                        ]}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>
      <div className="merger" aria-hidden="true">
        {branches.map((id) => (
          <i key={id} className={active.includes(id) ? 'linked' : rows[id]?.rejected ? 'cut' : ''}>
            {rows[id]?.rejected && <X size={15} />}
          </i>
        ))}
      </div>
      <div className={'child ' + (verified ? 'verified' : child?.rejected ? 'eliminated' : '')}>
        <div className="geneIcon">
          {child?.testing ? <LoaderCircle className="spin" size={24} /> : <GitMerge size={25} />}
        </div>
        <div className="inherited">
          <strong>
            {active.length
              ? parents + ' → Evolved'
              : exp?.status === 'done'
                ? 'Baseline retained'
                : 'Next generation'}
          </strong>
          {inherited.length ? (
            <div className="dna">
              {inherited.map((k) => (
                <span key={k}>
                  <b>{exp.inheritance[k].join('/')}</b>
                  {describe[k][child.design[k]]}
                </span>
              ))}
            </div>
          ) : (
            <small>
              {active.length
                ? 'Combining traits from eligible parents…'
                : 'Only designs passing all eight checks can contribute traits.'}
            </small>
          )}
        </div>
        {child && (
          <button className="childStats" onClick={() => inspect('evolved')}>
            {child.stats ? (
              <>
                <b>{child.stats.actions} actions</b>
                <span>
                  {child.stats.passed}/8 · {verified ? 'Verified' : 'Eliminated'}
                </span>
              </>
            ) : (
              <span>
                {project.scenarios[child.testing] || 'Preparing tests'} ·{' '}
                {child.checks?.length || 0}/8
              </span>
            )}
            <ArrowUpRight size={18} />
          </button>
        )}
      </div>
    </section>
  )
}
export function Failure({ exp, id, check }) {
  const ref = coupon(exp.rows.baseline)
  return (
    <div className="failure">
      <div className="diagnosis">
        <span>
          <X size={16} /> Excluded from the next generation
        </span>
        <h3>
          {check.size
            ? 'Wrong snowboard size'
            : check.id === 'coupon'
              ? 'Discount check failed'
              : 'Checkout check failed'}
        </h3>
        <p>{check.issue?.split('\n')[0]}</p>
        {(check.size || check.id === 'coupon') && (
          <div className="ledger">
            <div>
              Expected {check.expectedSize}
              <b>{amounts(check.expectedCents ?? ref?.cents)}</b>
            </div>
            <div>
              Recorded {check.size}
              <b className="red">{amounts(check.cents)}</b>
            </div>
          </div>
        )}
        <small>
          {check.actions} actions · {check.orders} simulated order(s) · No payment
        </small>
      </div>
      <img className="proof" alt="Actual checkout screenshot" src={evidence(exp, id, check.id)} />
    </div>
  )
}

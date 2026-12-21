import React, { useEffect, useState } from 'react'
import { Play, Pause, RotateCcw } from 'lucide-react'

export default function Replay({ exp, scenarios, labels, project }) {
  const [path, setPath] = useState(project.defaultPath)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const eliminated = project.version === 2 && ['A', 'B', 'C'].find((id) => exp.rows[id]?.rejected)
  const tracks = ['baseline', ...(eliminated ? [eliminated] : []), exp.winner].map((id) => ({
    check: exp.rows[id].checks.find((c) => c.id === path),
    id,
    trail: exp.rows[id].checks.find((c) => c.id === path).trail,
  }))
  const end = Math.max(...tracks.map((t) => t.trail.length))
  const done = step === end
  const url = (id, frame) => '/evidence/' + exp.id + '/' + id + '-' + path + '-' + frame + '.jpg'
  useEffect(() => {
    if (!playing || done) return
    const timer = setTimeout(
      () => setStep((t) => Math.min(t + 1, end)),
      project.version === 2 ? 740 : 930,
    )
    return () => clearTimeout(timer)
  }, [step, playing, end, done, project.version])
  return (
    <div className="note replay">
      <div className="tabs">
        {project.paths.map((k) => (
          <button
            className={k === path ? 'chosen' : ''}
            key={k}
            onClick={() => {
              setPath(k)
              setStep(0)
              setPlaying(false)
            }}
          >
            {scenarios[k]}
          </button>
        ))}
      </div>
      <div className={eliminated ? 'duo trio' : 'duo'}>
        {tracks.map(({ id, trail, check }) => {
          const frame = Math.min(step, trail.length)
          return (
            <div key={id}>
              <div className="rlabel">
                {labels[id]}
                {id === eliminated ? ' · Eliminated' : ''}
                <b>
                  {frame} / {trail.length} actions
                </b>
              </div>
              <img
                alt={labels[id] + ' after ' + frame + ' actions'}
                className="rframe"
                src={url(id, frame)}
              />
              {frame < trail.length && <img alt="" hidden src={url(id, frame + 1)} />}
              <div
                className={'rstep ' + (step >= trail.length ? (check.pass ? 'green' : 'red') : '')}
              >
                {step >= trail.length
                  ? project.sourceUrl
                    ? 'Link verified'
                    : (check.size ? check.size + ' · ' : '') +
                      (check.cents ? '$' + (check.cents / 100).toFixed(2) + ' · ' : '') +
                      (check.pass ? 'Order verified' : 'Failed check')
                  : !step
                    ? 'Start'
                    : trail[frame - 1]}
              </div>
            </div>
          )
        })}
      </div>
      <div className="player">
        <button
          className="action"
          onClick={() => {
            if (done) {
              setStep(0)
              setPlaying(true)
            } else setPlaying(!playing)
          }}
        >
          {done ? <RotateCcw size={15} /> : playing ? <Pause size={15} /> : <Play size={15} />}
          {done ? 'Replay' : playing ? 'Pause' : 'Play'}
        </button>
        <input
          aria-label="Action"
          type="range"
          value={step}
          min={0}
          max={end}
          onChange={(e) => {
            setStep(Number(e.target.value))
            setPlaying(false)
          }}
        />
        <code>
          {step} / {end}
        </code>
      </div>
      <small>
        Recorded browser frames aligned by action count. Playback speed does not measure elapsed
        time.
      </small>
    </div>
  )
}

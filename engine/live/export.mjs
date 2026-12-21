import { crc32, deflateRawSync } from 'node:zlib'
import { existsSync, readFileSync } from 'node:fs'
import { root, uuid } from './runner.mjs'

// Small ZIP32 writer for the local handoff. Entries are server-controlled ASCII names.
export function zip(entries) {
  const files = [],
    central = []
  let offset = 0,
    size = 0
  for (const [name, data] of entries) {
    const file = Buffer.from(name),
      raw = Buffer.from(data),
      compressed = deflateRawSync(raw, { level: 1 })
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50)
    head.writeUInt16LE(20, 4)
    head.writeUInt16LE(8, 8)
    head.writeUInt16LE(33, 12)
    head.writeUInt32LE(crc32(raw), 14)
    head.writeUInt32LE(compressed.length, 18)
    head.writeUInt32LE(raw.length, 22)
    head.writeUInt16LE(file.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50)
    entry.writeUInt16LE(20, 4)
    head.copy(entry, 6, 4, 30)
    entry.writeUInt32LE(offset, 42)
    files.push(head, file, compressed)
    central.push(entry, file)
    offset += head.length + file.length + compressed.length
    size += entry.length + file.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(size, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, ...central, end])
}
const json = (x) => JSON.stringify(x, null, 2)
export function bundle(r) {
  const report = [
    'DARWIN   /   ' + r.host,
    r.goal,
    r.url,
    r.created,
    r.verdict || r.issue || r.status,
    '',
    'Verification',
    ...(r.plan?.criteria || []),
    '',
    r.route?.evidence?.answer || 'No confirmed answer',
    ...(r.route?.evidence?.quotes || []),
    '',
    'Follow this route in a new anonymous browser.',
    ...(r.route?.steps || []).map((s, i) => i + 1 + '. ' + s.kind + ' · ' + s.name + ' ' + s.value),
    '',
    'Recheck the original destination and visible facts. Do not use the edited copy as the source of truth.',
    '',
  ]
  const entries = [],
    seen = new Set()
  function frames(list) {
    for (const f of list || []) {
      const path = root + r.id + '/' + f.file
      if (
        !uuid(f.file?.slice(0, -4)) ||
        !f.file.endsWith('.jpg') ||
        seen.has(path) ||
        !existsSync(path)
      )
        continue
      entries.push(['frames/' + f.file, readFileSync(path)])
      seen.add(path)
    }
  }
  for (const route of r.routes) {
    report.push(route.tag + ' · ' + (route.status || 'incomplete') + ' · ' + (route.issue || ''))
    for (const f of route.frames) report.push('  ' + f.label + '  frames/' + f.file)
    frames(route.frames)
  }
  report.push(
    '',
    'To undo any experiment, reload the original page in a fresh browser. No edits persist.',
    'After implementing a change, import test.json and choose Verify current site. The check uses no temporary edits.',
    '',
  )
  for (const v of r.variants) {
    report.push(
      v.id + '   ' + (v.grade?.score ?? 'unscored') + '   ' + (v.grade?.reason || ''),
      v.reason,
    )
    for (const o of v.ops)
      report.push(
        '  ' +
          o.description +
          ' · ' +
          o.target +
          (o.label ? ' → ' + o.label : '') +
          ' · step ' +
          (o.at + 1),
      )
    if (v.grade?.devices) {
      for (const [device, m] of Object.entries(v.grade.devices)) {
        const b = r.variants[0].grade?.devices?.[device]
        report.push(
          '  ' +
            device +
            ' medians · original → version · ' +
            b?.actions +
            ' → ' +
            m.actions +
            ' actions · ' +
            b?.ms +
            ' → ' +
            m.ms +
            ' ms',
        )
      }
    }
    for (const t of v.trials) {
      report.push(
        [
          t.device,
          t.round,
          t.pass ? 'pass' : t.issue || 'incomplete',
          t.actions + ' actions',
          t.ms + ' ms',
        ].join(' / '),
      )
      for (const f of t.frames) report.push('   ' + f.label + '    frames/' + f.file)
      for (const x of t.filterChecks || []) report.push('   ' + x.label + ' · ' + x.result)
      frames(t.frames)
    }
    report.push('')
  }
  report.push(
    'Scoring · Success 40 / Actions 20 / Browser time 15 / Discoverability estimate 15 / Visual estimate 10.',
    'Each viewport must match or beat the original success rate and preserve functionality. Scores describe scripted tests only.',
    'Import test.json into this local workspace to recheck, or use its URL and goal to run a new experiment.',
    'These changes require implementation and review by the site owner. No production code was changed.',
  )
  entries.push(
    ['Readme.txt', report.join('\n')],
    ['report.json', json(r)],
    [
      'test.json',
      json({
        schema: 'darwin.test.1',
        id: r.id,
        url: r.url,
        goal: r.goal,
        conditions: r.plan?.criteria,
        steps: r.route?.steps,
        expected: r.route?.evidence,
      }),
    ],
  )
  return zip(entries)
}

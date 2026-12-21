import { existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
if (existsSync('.env.local')) process.loadEnvFile('.env.local')
export const hasKey = () => !!process.env.FIREWORKS_API_KEY
export async function ask(prompt, session = randomUUID(), signal) {
  if (!hasKey()) throw Error('Nexus is not configured')
  const start = Date.now()
  const resp = await fetch('https://api.fireworks.ai/inference/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.FIREWORKS_API_KEY,
      'Content-Type': 'application/json',
      'x-fireworks-session-id': session,
    },
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(80000)])
      : AbortSignal.timeout(80000),
    body: JSON.stringify({
      model: 'auto',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 8192,
      reasoning_effort: 'low',
    }),
  })
  if (!resp.ok) throw Error('Nexus returned HTTP ' + resp.status)
  const r = await resp.json()
  const content = r.choices?.[0]?.message?.content?.trim()
  if (!content)
    throw Error(
      'No Nexus output ' +
        JSON.stringify([
          r.model,
          r.choices?.[0]?.finish_reason,
          r.usage?.total_tokens,
          r.error?.code,
        ]),
    )
  return { content, model: r.model, tokens: r.usage?.total_tokens, ms: Date.now() - start }
}

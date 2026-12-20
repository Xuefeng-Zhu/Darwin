// Local development harness. The proposed source is reviewed before integration.
import fs from 'node:fs'
import { ask } from '../engine/nexus.mjs'
const task = `Implement Darwin's pure checkout experiment scorer as a JS ES module. Output only code. No imports. No side effects or I/O. Export exactly two functions:
summarize(checks) takes an array of 8 objects {id,pass,actions}, where pass is boolean and actions a nonnegative integer counting deliberate clicks and fills. Return {passed,total,eligible,actions}. For actions sum only the 3 purchase paths with ids guest,returning,coupon (require each once). eligible only if all 8 unique checks passed, actions valid, purchase paths each positive. The full list is guest,returning,coupon,badCoupon,badZip,duplicate,mobile,edit. Never reward missing results.
chooseWinner(results) takes object mapping string id to array of checks. Return the string id of the eligible run with fewest combined purchase actions; tie prefer baseline then evolved then alphabetical. null if none.
Use short readable idiomatic JS. No markdown.`
const answer = await ask(task)
fs.mkdirSync('.data', { recursive: true })
fs.writeFileSync(
  '.data/scorer.candidate',
  answer.content.replace(/^\s*```[^\n]*\n/, '').replace(/```\s*$/, ''),
)
fs.writeFileSync(
  'scripts/development.json',
  JSON.stringify({ task, model: answer.model, usage: answer.tokens, ms: answer.ms }, null, 2),
)
console.log(answer.model, answer.tokens, answer.ms)

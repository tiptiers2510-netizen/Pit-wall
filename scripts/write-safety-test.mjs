/**
 * Write safety test — Milestone 1.1.1.
 *
 * Reads lib/clients/supabase.ts and checks every database write:
 *   - it is wrapped in the throwing() helper, so a failed write is reported
 *   - an insert or update asks for the written row (.select(...)), so a
 *     policy that silently rejects the write shows up as an error
 *
 * This is a source check, not a live database test. It runs with no server
 * and no Supabase project:
 *
 *   node scripts/write-safety-test.mjs
 */
import { readFileSync } from 'node:fs';

const SOURCE = new URL('../lib/clients/supabase.ts', import.meta.url);
const source = readFileSync(SOURCE, 'utf8');

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/** Return the text of an `await ...` statement, ending at the depth-0 `;`. */
function statementAt(start) {
  let depth = 0;
  let quote = null;
  let i = start;
  for (; i < source.length; i += 1) {
    const char = source[i];
    if (quote) {
      if (char === '\\') i += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      continue;
    }
    if (char === '(' || char === '[' || char === '{') depth += 1;
    else if (char === ')' || char === ']' || char === '}') {
      if (depth === 0) break;
      depth -= 1;
    } else if (char === ';' && depth === 0) break;
  }
  return source.slice(start, i + 1);
}

/** Collect every awaited statement that writes through the client. */
const statements = [];
const awaitPattern = /\bawait\s+/g;
let match;
while ((match = awaitPattern.exec(source)) !== null) {
  statements.push({ index: match.index, text: statementAt(match.index + match[0].length) });
}

const lineOf = (index) => source.slice(0, index).split('\n').length;

const writes = statements
  .filter((item) => /\.(from|rpc)\(/.test(item.text))
  .filter((item) => /\.(insert|update|delete|upsert)\(|\.rpc\(/.test(item.text));

console.log('\nMONOPOSTO PIT WALL — write safety test\n');

check('the file writes through the Supabase client', writes.length > 0, `${writes.length} writes found`);

const unwrapped = [];
const unchecked = [];

for (const item of writes) {
  const line = lineOf(item.index);
  const body = item.text.replace(/^await\s+/, '');
  if (!/^throwing\s*(<[^>]*>)?\s*\(/.test(body)) unwrapped.push(`line ${line}`);
  if (/\.(insert|update|upsert)\(/.test(item.text) && !/\.select\(/.test(item.text)) {
    unchecked.push(`line ${line}`);
  }
}

check(
  'every database write uses the throwing() helper',
  unwrapped.length === 0,
  unwrapped.length ? `unwrapped at ${unwrapped.join(', ')}` : `${writes.length} writes checked`,
);

check(
  'every insert and update reads the written row back',
  unchecked.length === 0,
  unchecked.length ? `no .select() at ${unchecked.join(', ')}` : `${writes.length} writes checked`,
);

/** True when a write matches every fragment and is wrapped in throwing(). */
function writtenAndChecked(...fragments) {
  return writes.some(
    (item) =>
      fragments.every((fragment) => item.text.includes(fragment)) &&
      /^throwing\s*(<[^>]*>)?\s*\(/.test(item.text.replace(/^\s+/, '')),
  );
}

const named = [
  ['session_started event insert', "'race_events'", "'session_started'"],
  ['session_ended event insert', "'race_events'", "'session_ended'"],
  ['compound_changed event insert', "'race_events'", "'compound_changed'"],
  ['strategy_recommendations insert', "'strategy_recommendations'", '.insert('],
  ['strategy_logged event insert', "'race_events'", "'strategy_logged'"],
];

for (const [label, ...fragments] of named) {
  check(`write path present and error-checked: ${label}`, writtenAndChecked(...fragments));
}

// pit_status must never be written straight to the table.
const directPit = writes.some(
  (item) =>
    item.text.includes("from('race_sessions')") &&
    /\.update\(/.test(item.text) &&
    /pit_status\s*[:=]/.test(item.text),
);
check('no direct pit_status update through the table', !directPit);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.log(`Failures: ${failures.join(', ')}`);
  process.exitCode = 1;
}

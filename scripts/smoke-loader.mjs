/**
 * Boot-contract smoke test for the browser half.
 *
 * The DSH client module loader keys a package's entry by its **package name**.
 * A bundle whose `__ModuleLoader__.load({ id })` names anything else leaves its
 * boot-graph row unsatisfied, so the loader runs the bundle a second time from
 * the row's fallback URL; that second execution trips the duplicate-factory
 * guard and the page boot dies with
 *
 *   client-modules: duplicate factory registration for "<id>" (bundle executed twice without invalidate?)
 *
 * This script evaluates `client.js` against the same facade the page installs,
 * checks that exactly one factory is registered and that its id is the package
 * name, then replays the loader's arrival decision:
 *
 *   row satisfied  -> the bundle stays executed once
 *   row missing    -> the loader would execute it again -> duplicate -> fatal
 *
 * Run with `npm test`.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import vm from 'node:vm'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const code = readFileSync(join(root, 'client.js'), 'utf8')

/** @type {Array<{ id: string, factory: unknown }>} */
const registrations = []
const facade = {
  load(registration) {
    if (typeof registration?.id !== 'string') throw new Error('registration must carry a string id')
    if (typeof registration.factory !== 'function') throw new Error(`registration "${registration.id}" must carry a factory`)
    if (registrations.some((entry) => entry.id === registration.id)) {
      throw new Error(
        `client-modules: duplicate factory registration for "${registration.id}" (bundle executed twice without invalidate?)`,
      )
    }
    registrations.push(registration)
  },
}

const sandbox = { window: { __ModuleLoader__: facade }, console }
vm.createContext(sandbox)
vm.runInContext(code, sandbox, { filename: 'client.js' })

const failures = []
if (registrations.length !== 1) {
  failures.push(`bundle registered ${registrations.length} factories; the page load expects exactly one`)
}
const registeredId = registrations[0]?.id
if (registeredId !== pkg.name) {
  failures.push(
    `factory id ${JSON.stringify(registeredId)} must equal the package name ${JSON.stringify(pkg.name)}; ` +
      'otherwise the loader cannot satisfy this package\'s boot row and re-executes the bundle',
  )
}

// Replay the loader's arrival decision: a row is satisfied only when a factory
// is registered under the row id (the package name).
const satisfiedRow = registrations.some((entry) => entry.id === pkg.name)
if (!satisfiedRow) {
  failures.push('boot row would stay unsatisfied -> fallback execution -> duplicate registration -> fatal boot')
}

if (failures.length > 0) {
  console.error('smoke-loader: FAILED')
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log(`smoke-loader: ok (${pkg.name}@${pkg.version} registers exactly one factory under its package name)`)

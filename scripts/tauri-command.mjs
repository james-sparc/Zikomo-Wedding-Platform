import { existsSync } from 'node:fs'
import { delimiter, resolve } from 'node:path'
import { spawn } from 'node:child_process'

// Optional workspace-local toolchain for machines with limited system disk space.
const local = resolve('../../.toolchains')
const env = { ...process.env }
if (existsSync(resolve(local, 'rustup-clean')) && !env.RUSTUP_HOME) {
  env.RUSTUP_HOME = resolve(local, 'rustup-clean')
  env.CARGO_HOME = env.CARGO_HOME || resolve(local, 'cargo')
  env.RUSTUP_TOOLCHAIN = env.RUSTUP_TOOLCHAIN || 'stable'
  const bin = resolve(env.RUSTUP_HOME, 'toolchains/stable-x86_64-pc-windows-msvc/bin')
  const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') || 'PATH'
  if (existsSync(bin)) env[pathKey] = bin + delimiter + (env[pathKey] || '')
  const tmp = resolve(local, 'tmp')
  if (existsSync(tmp)) { env.TEMP = tmp; env.TMP = tmp }
}
const child = spawn(process.platform === 'win32' ? 'tauri.cmd' : 'tauri', process.argv.slice(2), {
  stdio: 'inherit',
  env,
  shell: process.platform === 'win32',
})
child.on('error', (error) => { console.error(error.message); process.exitCode = 1 })
child.on('exit', (code) => { process.exitCode = code ?? 1 })

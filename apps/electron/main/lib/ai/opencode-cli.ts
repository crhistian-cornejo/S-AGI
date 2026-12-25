/**
 * OpenCode the way Bruh starts it: a private `opencode run` with JSON events.
 * Free models only answer from inside the CLI, so this does not call the public API.
 */
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { delimiter } from 'node:path'
import log from 'electron-log'

export const OPENCODE_DEFAULT_MODEL = 'opencode/deepseek-v4.1-flash-free'

/** Same limits Bruh uses when the turn must not edit the disk. */
const OPENCODE_CONFIG = JSON.stringify({
    permission: {
        edit: 'deny',
        external_directory: 'deny',
        webfetch: 'allow',
        bash: 'deny',
    },
})

export interface OpenCodeTurn {
    text: string
    model: string
    sessionId?: string
    promptTokens: number
    completionTokens: number
    error?: string
}

function cliPath(): string {
    const home = process.env.HOME || ''
    const extra = [
        '/opt/homebrew/bin',
        '/usr/local/bin',
        home ? `${home}/.local/bin` : '',
        home ? `${home}/.opencode/bin` : '',
    ].filter(Boolean)
    return [...extra, process.env.PATH || ''].join(delimiter)
}

function cliEnv(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {}
    for (const [key, value] of Object.entries(process.env)) {
        if (value === undefined) continue
        if (key.includes('API_KEY') || key.includes('TOKEN') || key.startsWith('CODEX_') || key.startsWith('CLAUDE')) {
            continue
        }
        env[key] = value
    }
    env.PATH = cliPath()
    env.NO_COLOR = '1'
    env.OPENCODE_CONFIG_CONTENT = OPENCODE_CONFIG
    return env
}

export function isOpenCodeInstalled(): boolean {
    return opencodeInstalled
}

let opencodeInstalled = false
let installChecked = false

export async function detectOpenCode(): Promise<boolean> {
    if (installChecked) return opencodeInstalled
    installChecked = true
    opencodeInstalled = await new Promise((resolve) => {
        const child = spawn('opencode', ['--version'], {
            env: cliEnv(),
            stdio: ['ignore', 'ignore', 'ignore'],
        })
        const timer = setTimeout(() => {
            child.kill()
            resolve(false)
        }, 4000)
        child.on('error', () => {
            clearTimeout(timer)
            resolve(false)
        })
        child.on('close', (code) => {
            clearTimeout(timer)
            resolve(code === 0)
        })
    })
    return opencodeInstalled
}

function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function readError(event: Record<string, unknown>): string {
    const error = asRecord(event.error)
    const data = asRecord(error?.data)
    const message = (typeof data?.message === 'string' && data.message)
        || (typeof error?.message === 'string' && error.message)
        || (typeof event.message === 'string' && event.message)
        || ''
    const status = typeof error?.status === 'number' ? error.status : 0
    return friendlyOpenCodeError(message, status)
}

export function friendlyOpenCodeError(message: string, status = 0): string {
    const lower = message.toLowerCase()
    if (!message && !status) return 'OpenCode no respondió.'
    if (
        status === 429
        || lower.includes('quota')
        || lower.includes('rate limit')
        || lower.includes('usage limit')
        || lower.includes('free-limit')
        || lower.includes('credit')
        || lower.includes('agot')
    ) {
        return 'OpenCode agotó su cuota. Elige otro modelo en el selector e inténtalo de nuevo.'
    }
    return message || 'OpenCode no respondió.'
}

/**
 * One `opencode run --standalone --archived --format json` turn.
 * Arguments match Bruh: `run --standalone --archived --format json -m <model> -- <prompt>`.
 */
export function runOpenCodeTurn(options: {
    prompt: string
    model: string
    signal?: AbortSignal
}): Promise<OpenCodeTurn> {
    const model = options.model || OPENCODE_DEFAULT_MODEL
    const args = ['run', '--standalone', '--archived', '--format', 'json', '--thinking', '-m', model, '--', options.prompt]

    return new Promise((resolve, reject) => {
        const child = spawn('opencode', args, {
            cwd: tmpdir(),
            env: cliEnv(),
            stdio: ['ignore', 'pipe', 'pipe'],
        })

        let stdout = ''
        let stderr = ''
        const turn: OpenCodeTurn = {
            text: '',
            model,
            promptTokens: 0,
            completionTokens: 0,
        }
        let settled = false

        const finish = (error?: Error) => {
            if (settled) return
            settled = true
            clearTimeout(timer)
            if (error) reject(error)
            else resolve(turn)
        }

        const timer = setTimeout(() => {
            child.kill()
            finish(new Error('OpenCode tardó demasiado y se detuvo.'))
        }, 180_000)

        const onAbort = () => {
            child.kill()
            finish(new Error('Generación cancelada.'))
        }
        options.signal?.addEventListener('abort', onAbort, { once: true })

        child.stdout?.setEncoding('utf8')
        child.stdout?.on('data', (chunk: string) => {
            stdout += chunk
            const lines = stdout.split('\n')
            stdout = lines.pop() || ''
            for (const line of lines) consume(line, turn)
        })
        child.stderr?.setEncoding('utf8')
        child.stderr?.on('data', (chunk: string) => {
            stderr += chunk
        })

        child.on('error', (error) => {
            options.signal?.removeEventListener('abort', onAbort)
            const missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
            finish(new Error(missing
                ? 'No encuentro el comando opencode. Instálalo y vuelve a abrir S-AGI.'
                : error.message))
        })

        child.on('close', (code) => {
            options.signal?.removeEventListener('abort', onAbort)
            if (stdout.trim()) consume(stdout, turn)
            if (options.signal?.aborted) {
                finish(new Error('Generación cancelada.'))
                return
            }
            if (turn.error && !turn.text) {
                log.warn('[OpenCode] run failed', { code, detail: turn.error })
                finish(new Error(turn.error))
                return
            }
            if (!turn.text && code !== 0) {
                const detail = friendlyOpenCodeError(stderr.trim().split('\n').filter(Boolean).pop() || '')
                log.warn('[OpenCode] run failed', { code, detail })
                finish(new Error(detail))
                return
            }
            finish()
        })
    })
}

function consume(line: string, turn: OpenCodeTurn) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('{')) return
    let event: Record<string, unknown>
    try {
        event = JSON.parse(trimmed) as Record<string, unknown>
    } catch {
        return
    }

    if (typeof event.sessionID === 'string') turn.sessionId = event.sessionID
    const part = asRecord(event.part)
    if (typeof part?.modelID === 'string') turn.model = part.modelID

    const type = typeof event.type === 'string' ? event.type : ''
    if (type === 'text' && typeof part?.text === 'string') {
        if (turn.text) turn.text += '\n\n'
        turn.text += part.text
        return
    }
    if (type === 'reasoning' || type === 'thinking') {
        return
    }
    if (type === 'step_finish') {
        const tokens = asRecord(part?.tokens)
        const n = (key: string) => {
            const value = tokens?.[key]
            return typeof value === 'number' ? value : 0
        }
        const cache = asRecord(tokens?.cache)
        turn.promptTokens += n('input') + (typeof cache?.read === 'number' ? cache.read : 0) + (typeof cache?.write === 'number' ? cache.write : 0)
        turn.completionTokens += n('output') + n('reasoning')
        return
    }
    if (type === 'error') {
        turn.error = readError(event)
    }
}

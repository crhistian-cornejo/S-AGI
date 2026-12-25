/**
 * Spreadsheet agent that generates through the OpenCode CLI, the same launch
 * Bruh uses, and runs S-AGI tools from the model's fenced calls.
 */
import log from 'electron-log'
import type { AIStreamEvent } from '@s-agi/core/types/ai'
import { executeTool } from '../trpc/routers/tools'
import { OPENCODE_DEFAULT_MODEL, runOpenCodeTurn } from './opencode-cli'

const MAX_STEPS = 6

const TOOL_GUIDE = `Herramientas. Si hace falta actuar, responde SOLO con uno o más bloques y nada de texto alrededor:

\`\`\`tool
{"name":"create_spreadsheet","arguments":{"name":"Ventas","columns":["Mes","Total"],"rows":"[[\\"Enero\\",120]]"}}
\`\`\`

Puedes usar:
- create_spreadsheet {name, columns: string[], rows?: string JSON de filas}
- update_cells {artifactId, updates: [{row, column, value}]} índices desde 0
- insert_formula {artifactId, cell, formula} formula con =
- format_cells {artifactId, range, format: {bold?, backgroundColor?, numberFormat?}}
- get_spreadsheet_summary {artifactId, maxRows?}
- get_range_values {artifactId, range}
- add_row {artifactId, values: any[], position?: "append"|"prepend"}
- create_document {name, content?}
- get_document_content {artifactId}
- replace_document_content {artifactId, content}
- navigate_to_tab {tab: "excel"|"doc"|"chat"|"gallery", artifactId?}

Cuando termines, escribe la respuesta en el idioma del usuario, sin bloques tool. No inventes el resultado de una herramienta. Usa el artifactId que devolvió create_spreadsheet.`

function extractTools(text: string): Array<{ name: string; arguments: Record<string, unknown> }> {
    const calls: Array<{ name: string; arguments: Record<string, unknown> }> = []
    const fenced = /```tool\s*([\s\S]*?)```/g
    let match: RegExpExecArray | null
    while ((match = fenced.exec(text))) {
        const parsed = parseCall(match[1] || '')
        if (parsed) calls.push(parsed)
    }
    return calls
}

function parseCall(raw: string): { name: string; arguments: Record<string, unknown> } | null {
    try {
        const value = JSON.parse(raw.trim()) as { name?: string; arguments?: Record<string, unknown> }
        if (!value?.name) return null
        return { name: value.name, arguments: value.arguments || {} }
    } catch {
        return null
    }
}

function visibleText(text: string): string {
    return text.replace(/```tool\s*[\s\S]*?```/g, '').replace(/\n{3,}/g, '\n\n').trim()
}

export async function runOpenCodeAgent(options: {
    prompt: string
    modelId?: string
    messages?: Array<{ role: string; content: string }>
    chatId: string
    userId: string
    contextNote?: string
    signal?: AbortSignal
    emit: (event: AIStreamEvent) => void
}): Promise<void> {
    const model = options.modelId || OPENCODE_DEFAULT_MODEL
    const history = (options.messages || [])
        .filter((message) => message.role === 'user' || message.role === 'assistant')
        .slice(-12)
        .map((message) => `${message.role === 'user' ? 'Usuario' : 'Asistente'}: ${message.content}`)
        .join('\n\n')

    let transcript = [
        'Eres S-AGI. Creas y corriges hojas, documentos y fórmulas. Responde corto.',
        options.contextNote || '',
        TOOL_GUIDE,
        history ? `Conversación previa:\n${history}` : '',
        `Pedido actual:\n${options.prompt}`,
    ].filter(Boolean).join('\n\n')

    let promptTokens = 0
    let completionTokens = 0
    let steps = 0
    const shown: string[] = []

    for (let step = 0; step < MAX_STEPS; step += 1) {
        if (options.signal?.aborted) {
            options.emit({ type: 'error', error: 'Generación cancelada.' })
            return
        }

        let turn
        try {
            turn = await runOpenCodeTurn({ prompt: transcript, model, signal: options.signal })
        } catch (error) {
            const message = error instanceof Error ? error.message : 'OpenCode falló.'
            log.error('[OpenCode] turn failed', message)
            options.emit({ type: 'error', error: message })
            options.emit({
                type: 'finish',
                totalSteps: steps,
                usage: { promptTokens, completionTokens },
            })
            return
        }

        promptTokens += turn.promptTokens
        completionTokens += turn.completionTokens
        steps += 1

        const calls = extractTools(turn.text)
        const prose = visibleText(turn.text)
        if (prose) {
            shown.push(prose)
            options.emit({ type: 'text-delta', delta: shown.length > 1 ? `\n\n${prose}` : prose })
        }

        if (calls.length === 0) break

        const results: string[] = []
        for (const call of calls) {
            const toolCallId = `oc-${step}-${call.name}-${results.length}`
            options.emit({
                type: 'tool-call-start',
                toolCallId,
                toolName: call.name,
                args: call.arguments,
            })
            options.emit({
                type: 'tool-call-done',
                toolCallId,
                toolName: call.name,
                args: call.arguments,
            })
            try {
                const result = await executeTool(call.name, call.arguments, options.chatId, options.userId)
                options.emit({
                    type: 'tool-result',
                    toolCallId,
                    toolName: call.name,
                    result,
                    success: true,
                })
                results.push(`${call.name}: ${JSON.stringify(result).slice(0, 4000)}`)
            } catch (error) {
                const message = error instanceof Error ? error.message : 'La herramienta falló.'
                options.emit({
                    type: 'tool-result',
                    toolCallId,
                    toolName: call.name,
                    result: { error: message },
                    success: false,
                })
                results.push(`${call.name} falló: ${message}`)
            }
        }

        transcript += `\n\nResultados de herramientas:\n${results.join('\n')}\n\nSigue con el pedido. Si ya está, responde al usuario sin bloques tool.`
    }

    const finalText = shown.join('\n\n').trim()
    options.emit({ type: 'text-done', text: finalText })
    options.emit({
        type: 'finish',
        totalSteps: steps,
        usage: { promptTokens, completionTokens, reasoningTokens: 0 },
    })
}

export async function openCodeTitle(prompt: string, model?: string): Promise<string> {
    const turn = await runOpenCodeTurn({
        model: model || OPENCODE_DEFAULT_MODEL,
        prompt: `Escribe un título de 5 palabras como máximo para este mensaje. Sin comillas ni punto final.\n\n${prompt.slice(0, 500)}`,
    })
    return visibleText(turn.text).split('\n')[0]?.replace(/^["']|["']$/g, '').slice(0, 80) || ''
}

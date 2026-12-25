import { z } from 'zod'

// ============================================================================
// AI Provider & Model Definitions
// ============================================================================

/**
 * Available AI Providers
 * - 'openai': Standard OpenAI API (requires API key)
 * - 'chatgpt-plus': ChatGPT Plus/Pro via Codex OAuth (uses subscription)
 * - 'zai': Z.AI Coding Plan (GLM models via OpenAI-compatible endpoint)
 * - 'claude': Claude Pro/Max via OAuth (uses subscription)
 */
export type AIProvider = 'openai' | 'chatgpt-plus' | 'zai' | 'claude' | 'cerebras' | 'groq' | 'ollama' | 'opencode'

/**
 * - 'none': No reasoning (GPT-5.2, lowest latency)
 * - 'low': Low reasoning effort (default)
 * - 'medium': Medium reasoning effort
 * - 'high': High reasoning effort
 */
export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high'

/** Instant / Thinking / Auto (solo GPT-5.2) */
export type ResponseMode = 'instant' | 'thinking' | 'auto'

/** Reasoning summary levels */
export type ReasoningSummary = 'auto' | 'concise' | 'detailed'

/**
 * Provider capability flags that drive routing decisions.
 * Replaces scattered if/else provider branching throughout ai.ts.
 */
export interface ProviderCapabilities {
    /** Whether this provider supports function/tool calling */
    supportsTools: boolean
    /** Whether this provider supports OpenAI Responses API native web search */
    supportsNativeWebSearch: boolean
    /** Whether this provider does server-side web search (e.g. Groq compound models) */
    supportsServerWebSearch: boolean
    /** Whether this provider supports code interpreter */
    supportsCodeInterpreter: boolean
    /** Whether this provider supports file search */
    supportsFileSearch: boolean
    /** Whether this provider supports reasoning/thinking */
    supportsReasoning: boolean
    /** Whether this provider can process image inputs */
    supportsImages: boolean
    /** Whether this provider can call the generate_image tool (requires OpenAI Images API access) */
    supportsImageGeneration: boolean
    /** Format for reasoning parameters when making API calls */
    reasoningParamFormat?: 'ai-sdk' | 'cerebras' | 'cerebras-toggle' | 'groq-gpt-oss' | 'groq-qwen' | 'zai-thinking'
    /** Which streaming API path to use */
    streamingApi: 'ai-sdk' | 'responses-api' | 'chat-completions'
    /** Authentication type */
    authType: 'api-key' | 'oauth' | 'none'
}

export interface ModelDefinition {
    id: string
    provider: AIProvider
    name: string
    description?: string
    contextWindow?: number
    supportsImages?: boolean
    supportsTools?: boolean
    /** Whether the model supports OpenAI's native web search via Responses API */
    supportsNativeWebSearch?: boolean
    /** Whether the model supports code interpreter */
    supportsCodeInterpreter?: boolean
    /** Whether the model supports file search */
    supportsFileSearch?: boolean
    /** Whether the model supports reasoning/thinking with configurable effort */
    supportsReasoning?: boolean
    /** Default reasoning effort for this model */
    defaultReasoningEffort?: ReasoningEffort
    /** Whether this model is included with subscription (no per-token cost) */
    includedInSubscription?: boolean
    /** When set, model ID to send to the API (e.g. gpt-5.2-openai -> gpt-5.2) */
    modelIdForApi?: string
    /** When true, supports ResponseMode: Instant / Thinking / Auto (solo GPT-5.2) */
    supportsResponseMode?: boolean
    /** When true, the model performs web search server-side automatically (e.g. Groq compound).
     *  No tool params needed — results come in message.executed_tools */
    supportsServerWebSearch?: boolean
    /** Resolved capability flags for this model. Computed from model + provider defaults. */
    capabilities?: ProviderCapabilities
}

/**
 * Text models published for 2026.
 * Ids and context windows come from the OpenAI model catalog and the ChatGPT/Codex model guide.
 * API entries use a `-openai` catalog id so they do not collide with the subscription id.
 */
const GPT_2026: Array<{
    id: string
    name: string
    description: string
    contextWindow?: number
    supportsReasoning?: boolean
    defaultReasoningEffort?: ReasoningEffort
}> = [
    {
        id: 'gpt-6.3-astra',
        name: 'GPT-6.3 Astra',
        description: 'Flagship for hard coding, design, and research',
        contextWindow: 1050000,
    },
    {
        id: 'gpt-6.2-sol',
        name: 'GPT-6.2 Sol',
        description: 'Everyday coding, writing, and agents',
        contextWindow: 1050000,
    },
    {
        id: 'gpt-6.1-terra',
        name: 'GPT-6.1 Terra',
        description: 'Fast writing, visual understanding, and computer use',
    },
    {
        id: 'gpt-6-luna',
        name: 'GPT-6 Luna',
        description: 'Efficient model for focused, high-volume tasks',
        contextWindow: 1050000,
        defaultReasoningEffort: 'high',
    },
    {
        id: 'gpt-6.2-astra',
        name: 'GPT-6.2 Astra',
        description: 'Previous Astra for complex coding and research',
    },
    {
        id: 'gpt-6-astra',
        name: 'GPT-6 Astra',
        description: 'Reasoning model for code, apps, and research',
    },
    {
        id: 'gpt-6.1-sol',
        name: 'GPT-6.1 Sol',
        description: 'Earlier Sol model',
    },
    {
        id: 'gpt-6-sol',
        name: 'GPT-6 Sol',
        description: 'Coding and agent workflows',
    },
    {
        id: 'chat-latest',
        name: 'Chat Latest',
        description: 'Latest Instant model used in ChatGPT',
        contextWindow: 400000,
        supportsReasoning: false,
    },
]

const GPT_2026_API_ONLY: typeof GPT_2026 = [
    { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol', description: 'GPT-5.6 flagship for complex professional work' },
    { id: 'gpt-5.6-terra', name: 'GPT-5.6 Terra', description: 'GPT-5.6 model that balances intelligence and cost' },
    { id: 'gpt-5.6-luna', name: 'GPT-5.6 Luna', description: 'GPT-5.6 model for cost-sensitive workloads' },
    { id: 'gpt-5.5', name: 'GPT-5.5', description: 'Coding and professional work' },
    { id: 'gpt-5.5-pro', name: 'GPT-5.5 Pro', description: 'More precise GPT-5.5 responses' },
    { id: 'gpt-5.4', name: 'GPT-5.4', description: 'Affordable model for coding and professional work' },
    { id: 'gpt-5.4-pro', name: 'GPT-5.4 Pro', description: 'More precise GPT-5.4 responses' },
    { id: 'gpt-5.4-mini', name: 'GPT-5.4 Mini', description: 'Mini model for coding, computer use, and subagents' },
    { id: 'gpt-5.2-pro', name: 'GPT-5.2 Pro', description: 'More precise GPT-5.2 responses' },
]

function gptTextModel(
    spec: (typeof GPT_2026)[number],
    provider: 'openai' | 'chatgpt-plus',
): ModelDefinition {
    const catalogId = provider === 'openai' ? `${spec.id}-openai` : spec.id
    return {
        id: catalogId,
        provider,
        name: spec.name,
        description: provider === 'chatgpt-plus' ? `${spec.description} (ChatGPT Plus)` : `${spec.description} (OpenAI API)`,
        ...(spec.contextWindow ? { contextWindow: spec.contextWindow } : {}),
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: spec.supportsReasoning !== false,
        ...(spec.supportsReasoning === false ? {} : { defaultReasoningEffort: spec.defaultReasoningEffort ?? 'medium' }),
        ...(provider === 'chatgpt-plus' ? { includedInSubscription: true } : { modelIdForApi: spec.id }),
    }
}

function claudeTextModel(
    id: string,
    name: string,
    description: string,
    contextWindow = 1000000,
): ModelDefinition {
    return {
        id,
        provider: 'claude',
        name,
        description,
        contextWindow,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        includedInSubscription: true,
    }
}

const CHATGPT_PLUS_2026 = Object.fromEntries(
    GPT_2026.map((spec) => [spec.id, gptTextModel(spec, 'chatgpt-plus')]),
) as Record<string, ModelDefinition>

const OPENAI_2026 = Object.fromEntries(
    [...GPT_2026, ...GPT_2026_API_ONLY].map((spec) => [`${spec.id}-openai`, gptTextModel(spec, 'openai')]),
) as Record<string, ModelDefinition>

const CLAUDE_2026 = {
    'claude-opus-5-6': claudeTextModel('claude-opus-5-6', 'Claude Opus 5.6', 'Flagship for long-running coding and knowledge work'),
    'claude-sonnet-5-6': claudeTextModel('claude-sonnet-5-6', 'Claude Sonnet 5.6', 'Best combination of speed and intelligence'),
    'claude-fable-5-2': claudeTextModel('claude-fable-5-2', 'Claude Fable 5.2', 'Demanding reasoning and long-horizon work'),
    'claude-haiku-5-5': claudeTextModel('claude-haiku-5-5', 'Claude Haiku 5.5', 'Fast model for classification, extraction, and routing'),
    'claude-opus-5-5': claudeTextModel('claude-opus-5-5', 'Claude Opus 5.5', 'Previous Opus generation'),
    'claude-opus-5': claudeTextModel('claude-opus-5', 'Claude Opus 5', 'Opus 5'),
    'claude-opus-4-8': claudeTextModel('claude-opus-4-8', 'Claude Opus 4.8', 'Opus 4.8'),
    'claude-opus-4-7': claudeTextModel('claude-opus-4-7', 'Claude Opus 4.7', 'Opus 4.7'),
    'claude-opus-4-6': claudeTextModel('claude-opus-4-6', 'Claude Opus 4.6', 'Opus 4.6'),
    'claude-sonnet-5-5': claudeTextModel('claude-sonnet-5-5', 'Claude Sonnet 5.5', 'Previous Sonnet generation'),
    'claude-sonnet-5': claudeTextModel('claude-sonnet-5', 'Claude Sonnet 5', 'Sonnet 5'),
    'claude-sonnet-4-6': claudeTextModel('claude-sonnet-4-6', 'Claude Sonnet 4.6', 'Sonnet 4.6'),
    'claude-haiku-4-5': claudeTextModel('claude-haiku-4-5', 'Claude Haiku 4.5', 'Fast Haiku 4.5', 200000),
} as const satisfies Record<string, ModelDefinition>

/**
 * All available AI models with metadata
 * GPT-5 family with full Responses API support
 */
export const AI_MODELS: Record<string, ModelDefinition> = {
    ...OPENAI_2026,
    // ========================================================================
    // GPT-5 Family - Full flagship models with all capabilities
    // ========================================================================
    'gpt-5': {
        id: 'gpt-5',
        provider: 'openai',
        name: 'GPT-5',
        description: 'Most capable GPT-5 model with full reasoning',
        contextWindow: 256000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium'
    },
    'gpt-5-mini': {
        id: 'gpt-5-mini',
        provider: 'openai',
        name: 'GPT-5 Mini',
        description: 'Fast and efficient GPT-5 variant',
        contextWindow: 256000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'low'
    },
    'gpt-5-nano': {
        id: 'gpt-5-nano',
        provider: 'openai',
        name: 'GPT-5 Nano',
        description: 'Ultra-fast lightweight GPT-5 for quick tasks',
        contextWindow: 128000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'low'
    },

    // ========================================================================
    // ChatGPT Plus/Pro Models (via Codex OAuth - included in subscription)
    // These models use the ChatGPT subscription, no per-token cost
    // ========================================================================
    ...CHATGPT_PLUS_2026,
    'gpt-5.1-codex-max': {
        id: 'gpt-5.1-codex-max',
        provider: 'chatgpt-plus',
        name: 'GPT-5.1 Codex Max',
        description: 'Maximum capability Codex model (ChatGPT Plus)',
        contextWindow: 256000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'high',
        includedInSubscription: true
    },
    'gpt-5.1-codex-mini': {
        id: 'gpt-5.1-codex-mini',
        provider: 'chatgpt-plus',
        name: 'GPT-5.1 Codex Mini',
        description: 'Efficient Codex model (ChatGPT Plus)',
        contextWindow: 256000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'low',
        includedInSubscription: true
    },
    'gpt-5.2': {
        id: 'gpt-5.2',
        provider: 'chatgpt-plus',
        name: 'GPT-5.2',
        description: 'Earlier GPT model (ChatGPT Plus)',
        contextWindow: 256000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        includedInSubscription: true,
        supportsResponseMode: true
    },
    'gpt-5.2-codex': {
        id: 'gpt-5.2-codex',
        provider: 'chatgpt-plus',
        name: 'GPT-5.2 Codex',
        description: 'GPT-5.2 with Codex capabilities (ChatGPT Plus)',
        contextWindow: 256000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        includedInSubscription: true
    },

    // GPT-5.2 vía OpenAI API (pago por uso; precios Standard $1.75/$14 por 1M)
    'gpt-5.2-openai': {
        id: 'gpt-5.2-openai',
        provider: 'openai',
        name: 'GPT-5.2',
        description: 'GPT-5.2 via OpenAI API (Instant/Thinking/Auto)',
        contextWindow: 256000,
        supportsImages: true,
        supportsTools: true,
        supportsNativeWebSearch: true,
        supportsCodeInterpreter: true,
        supportsFileSearch: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        modelIdForApi: 'gpt-5.2',
        supportsResponseMode: true
    },

    // ========================================================================
    // Z.AI GLM Models (OpenAI-compatible)
    // @see https://docs.z.ai/api-reference
    // ========================================================================
    'GLM-4.7': {
        id: 'GLM-4.7',
        provider: 'zai',
        name: 'GLM-4.7',
        description: 'Z.AI main model with thinking mode support',
        contextWindow: 128000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium'
    },
    'GLM-4.7-Flash': {
        id: 'GLM-4.7-Flash',
        provider: 'zai',
        name: 'GLM-4.7 Flash',
        description: 'Fast Z.AI model for quick tasks (free tier fallback)',
        contextWindow: 128000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true // Free tier fallback
    },

    // ========================================================================
    // Cerebras Models (OpenAI-compatible, fastest inference)
    // @see https://inference-docs.cerebras.ai
    // Free tier: 1M tokens/day, all models available
    // Reasoning: only gpt-oss-120b supports reasoning_effort (low/medium/high)
    // ========================================================================
    'gpt-oss-120b': {
        id: 'gpt-oss-120b',
        provider: 'cerebras',
        name: 'GPT-OSS 120B',
        description: 'Reasoning model with configurable effort via Cerebras',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium'
    },
    'qwen-3-235b-a22b-instruct-2507': {
        id: 'qwen-3-235b-a22b-instruct-2507',
        provider: 'cerebras',
        name: 'Qwen 3 235B',
        description: 'Multilingual instruction model via Cerebras (non-thinking, preview)',
        contextWindow: 65000, // 65K on free tier, 131K on paid
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
    },
    'cerebras-qwen-3-32b': {
        id: 'cerebras-qwen-3-32b',
        provider: 'cerebras',
        name: 'Qwen 3 32B (Cerebras)',
        description: 'Hybrid reasoning model with/without thinking via Cerebras',
        contextWindow: 32768,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        modelIdForApi: 'qwen-3-32b'
    },
    'cerebras-llama-3.3-70b': {
        id: 'cerebras-llama-3.3-70b',
        provider: 'cerebras',
        name: 'Llama 3.3 70B (Cerebras)',
        description: 'Meta Llama 3.3 via Cerebras — fast chat, coding, reasoning',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        modelIdForApi: 'llama-3.3-70b'
    },
    'cerebras-llama3.1-8b': {
        id: 'cerebras-llama3.1-8b',
        provider: 'cerebras',
        name: 'Llama 3.1 8B (Cerebras)',
        description: 'Ultra-fast small model via Cerebras — real-time chat, quick tasks',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        modelIdForApi: 'llama3.1-8b'
    },
    'cerebras-zai-glm-4.7': {
        id: 'cerebras-zai-glm-4.7',
        provider: 'cerebras',
        name: 'GLM 4.7 (Cerebras)',
        description: 'Z.AI GLM model via Cerebras — coding, reasoning (preview)',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        modelIdForApi: 'zai-glm-4.7'
    },

    // ========================================================================
    // Groq Models (OpenAI-compatible, ultra-fast inference)
    // @see https://console.groq.com/docs
    // Free tier: per-model RPM/RPD/TPM/TPD limits
    // Reasoning: gpt-oss-120b supports reasoning_effort (low/medium/high)
    //            qwen3-32b supports reasoning_effort (none/default)
    // ========================================================================
    'groq-gpt-oss-120b': {
        id: 'groq-gpt-oss-120b',
        provider: 'groq',
        name: 'GPT-OSS 120B (Groq)',
        description: 'Reasoning model via Groq (30 RPM, 8K TPM, 200K TPD)',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        modelIdForApi: 'openai/gpt-oss-120b'
    },
    'groq-gpt-oss-20b': {
        id: 'groq-gpt-oss-20b',
        provider: 'groq',
        name: 'GPT-OSS 20B (Groq)',
        description: 'Fast reasoning model via Groq (30 RPM, 15K TPM, 500K TPD)',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        modelIdForApi: 'openai/gpt-oss-20b'
    },
    'groq-kimi-k2': {
        id: 'groq-kimi-k2',
        provider: 'groq',
        name: 'Kimi K2 Instruct (Groq)',
        description: 'Moonshot Kimi K2 via Groq (60 RPM, 10K TPM, 300K TPD)',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        modelIdForApi: 'moonshotai/kimi-k2-instruct-0905'
    },
    'groq-qwen3-32b': {
        id: 'groq-qwen3-32b',
        provider: 'groq',
        name: 'Qwen 3 32B (Groq)',
        description: 'Qwen 3 with reasoning via Groq (60 RPM, 6K TPM, 500K TPD)',
        contextWindow: 32768,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        modelIdForApi: 'qwen/qwen3-32b'
    },
    'groq-llama-3.3-70b': {
        id: 'groq-llama-3.3-70b',
        provider: 'groq',
        name: 'Llama 3.3 70B (Groq)',
        description: 'Meta Llama 3.3 via Groq (30 RPM, 12K TPM, 100K TPD)',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        modelIdForApi: 'llama-3.3-70b-versatile'
    },
    'groq-llama-4-scout': {
        id: 'groq-llama-4-scout',
        provider: 'groq',
        name: 'Llama 4 Scout (Groq)',
        description: 'Multimodal vision model via Groq — images, OCR, tool use (30 RPM, 30K TPM, 500K TPD)',
        contextWindow: 128000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: false,
        modelIdForApi: 'meta-llama/llama-4-scout-17b-16e-instruct'
    },
    'groq-llama-4-maverick': {
        id: 'groq-llama-4-maverick',
        provider: 'groq',
        name: 'Llama 4 Maverick (Groq)',
        description: 'Multimodal vision model via Groq — images, OCR, tool use (30 RPM, 30K TPM, 500K TPD)',
        contextWindow: 128000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: false,
        modelIdForApi: 'meta-llama/llama-4-maverick-17b-128e-instruct'
    },

    // Groq Compound Models — server-side web search (automatic)
    // These models perform web search automatically without needing any tools
    // Results come in message.executed_tools[0].search_results
    // @see https://console.groq.com/docs/web-search
    'groq-compound': {
        id: 'groq-compound',
        provider: 'groq',
        name: 'Compound (Groq)',
        description: 'Groq compound with built-in web search, auto-citations. Best for real-time info.',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: false, // No function tools — web search is server-side
        supportsReasoning: false,
        supportsServerWebSearch: true,
        modelIdForApi: 'groq/compound'
    },
    'groq-compound-mini': {
        id: 'groq-compound-mini',
        provider: 'groq',
        name: 'Compound Mini (Groq)',
        description: 'Groq compound-mini with built-in web search. Faster, lighter.',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: false, // No function tools — web search is server-side
        supportsReasoning: false,
        supportsServerWebSearch: true,
        modelIdForApi: 'groq/compound-mini'
    },

    // ========================================================================
    // Claude Models (via OAuth - included in Pro/Max subscription)
    // Current ids: https://platform.claude.com/docs/en/about-claude/models/overview
    // ========================================================================
    ...CLAUDE_2026,
    'claude-opus-4-5-20251101': {
        id: 'claude-opus-4-5-20251101',
        provider: 'claude',
        name: 'Claude Opus 4.5',
        description: 'Most capable Claude model with extended thinking',
        contextWindow: 200000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'high',
        includedInSubscription: true
    },
    'claude-sonnet-4-5-20250929': {
        id: 'claude-sonnet-4-5-20250929',
        provider: 'claude',
        name: 'Claude Sonnet 4.5',
        description: 'Balanced performance and speed',
        contextWindow: 200000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: true,
        defaultReasoningEffort: 'medium',
        includedInSubscription: true
    },
    'claude-haiku-4-5-20251001': {
        id: 'claude-haiku-4-5-20251001',
        provider: 'claude',
        name: 'Claude Haiku 4.5',
        description: 'Fast and efficient for quick tasks',
        contextWindow: 200000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true
    },

    // ========================================================================
    // OpenCode — free models from the local CLI (`opencode models`)
    // ========================================================================
    'opencode/deepseek-v4.1-flash-free': {
        id: 'opencode/deepseek-v4.1-flash-free',
        provider: 'opencode',
        name: 'DeepSeek V4.1 Flash',
        description: 'Modelo gratis de OpenCode, el mismo que usa Bruh por defecto',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/mimo-v2.6-flash-free': {
        id: 'opencode/mimo-v2.6-flash-free',
        provider: 'opencode',
        name: 'MiMo V2.6 Flash',
        description: 'Modelo gratis de OpenCode',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/nemotron-3.5-lightning-free': {
        id: 'opencode/nemotron-3.5-lightning-free',
        provider: 'opencode',
        name: 'Nemotron 3.5 Lightning',
        description: 'Modelo gratis y rápido de OpenCode',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/nemotron-3.5-super-vl-free': {
        id: 'opencode/nemotron-3.5-super-vl-free',
        provider: 'opencode',
        name: 'Nemotron 3.5 Super VL',
        description: 'Modelo gratis de OpenCode con visión',
        contextWindow: 128000,
        supportsImages: true,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/big-pickle': {
        id: 'opencode/big-pickle',
        provider: 'opencode',
        name: 'Big Pickle',
        description: 'Modelo gratis de OpenCode',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/hy4-flash-free': {
        id: 'opencode/hy4-flash-free',
        provider: 'opencode',
        name: 'HY4 Flash',
        description: 'Modelo gratis de OpenCode',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/flint-v1.1-free': {
        id: 'opencode/flint-v1.1-free',
        provider: 'opencode',
        name: 'Flint V1.1',
        description: 'Modelo gratis de OpenCode',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/iceman-free': {
        id: 'opencode/iceman-free',
        provider: 'opencode',
        name: 'Iceman',
        description: 'Modelo gratis de OpenCode',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },
    'opencode/muse-ember-1.1-free': {
        id: 'opencode/muse-ember-1.1-free',
        provider: 'opencode',
        name: 'Muse Ember 1.1',
        description: 'Modelo gratis de OpenCode',
        contextWindow: 128000,
        supportsImages: false,
        supportsTools: true,
        supportsReasoning: false,
        includedInSubscription: true,
    },

    // ========================================================================
    // Ollama Models — 100% dynamic, discovered at runtime via `ollama serve`
    // No hardcoded models here. See `listOllamaModels` tRPC endpoint.
    // ========================================================================
} as const

/**
 * Default models per provider
 */
export const DEFAULT_MODELS: Record<AIProvider, string> = {
    openai: 'gpt-6.3-astra-openai',
    'chatgpt-plus': 'gpt-6.3-astra',
    zai: 'GLM-4.7-Flash',
    claude: 'claude-sonnet-5-6',
    cerebras: 'gpt-oss-120b',
    groq: 'groq-gpt-oss-120b',
    ollama: '',
    opencode: 'opencode/deepseek-v4.1-flash-free',
}

/**
 * Get models by provider
 */
export function getModelsByProvider(provider: AIProvider): ModelDefinition[] {
    const models = Object.values(AI_MODELS).filter((m) => m.provider === provider)

    // Hide legacy GPT-5 in OpenAI API model selectors.
    if (provider === 'openai') {
        return models.filter((m) => m.id !== 'gpt-5')
    }

    return models
}

/**
 * Get model definition by ID
 */
export function getModelById(modelId: string): ModelDefinition | undefined {
    const direct = AI_MODELS[modelId]
    if (direct) return direct

    // Normalize case-insensitive lookups for GLM models
    const normalized = modelId.trim().toLowerCase()
    if (normalized === 'glm-4.7') {
        return AI_MODELS['GLM-4.7']
    }
    if (normalized === 'glm-4.7-flash') {
        return AI_MODELS['GLM-4.7-Flash']
    }

    // Dynamic Ollama models (not in static AI_MODELS)
    if (modelId.startsWith('ollama:')) {
        const apiId = modelId.slice('ollama:'.length)
        return {
            id: modelId,
            provider: 'ollama',
            name: apiId,
            contextWindow: 128000,
            supportsTools: true,
            supportsReasoning: false,
            modelIdForApi: apiId,
            includedInSubscription: true,
        }
    }

    return undefined
}

/**
 * Resolve a model for a provider, falling back to provider defaults when needed.
 */
export function resolveModelForProvider(
    provider: AIProvider,
    modelId?: string
): ModelDefinition {
    const candidate = modelId ? getModelById(modelId) : undefined
    if (candidate && candidate.provider === provider) {
        return candidate
    }

    // Ollama models are 100% dynamic — create a ModelDefinition on the fly
    if (provider === 'ollama') {
        const ollamaModelId = modelId || ''
        const apiId = ollamaModelId.startsWith('ollama:')
            ? ollamaModelId.slice('ollama:'.length)
            : ollamaModelId
        return {
            id: ollamaModelId,
            provider: 'ollama',
            name: apiId || 'Ollama',
            contextWindow: 128000,
            supportsTools: true,
            supportsReasoning: false,
            modelIdForApi: apiId,
            includedInSubscription: true,
        }
    }

    const fallbackId = DEFAULT_MODELS[provider]
    const fallback = getModelById(fallbackId)
    if (!fallback) {
        throw new Error(`Default model not found for provider: ${provider}`)
    }

    return fallback
}

/**
 * Resolve the API model ID, honoring modelIdForApi when provided.
 */
export function resolveModelIdForApi(modelId: string): string {
    const model = getModelById(modelId)
    if (model?.modelIdForApi) return model.modelIdForApi

    // For dynamic Ollama models not in AI_MODELS, strip the 'ollama:' prefix
    if (!model && modelId.startsWith('ollama:')) {
        return modelId.slice('ollama:'.length)
    }

    return modelId
}

/**
 * Only OpenAI Responses IDs start with "resp_".
 * Ignore other values (e.g. Claude session IDs) when chaining requests.
 */
export function sanitizeOpenAiResponseId(
    responseId?: string
): string | undefined {
    return responseId?.startsWith('resp_') ? responseId : undefined
}

/**
 * Get models that support reasoning
 */
export function getReasoningModels(): ModelDefinition[] {
    return Object.values(AI_MODELS).filter(m => m.supportsReasoning)
}

// ============================================================================
// AI Streaming Event Types
// ============================================================================

// Annotation types for web search and file search results
export interface UrlCitationAnnotation {
    type: 'url_citation'
    url: string
    title?: string
    startIndex: number
    endIndex: number
}

export interface FileCitationAnnotation {
    type: 'file_citation'
    fileId: string
    filename: string
    index: number
}

export type Annotation = UrlCitationAnnotation | FileCitationAnnotation

/**
 * Events emitted during AI streaming to the renderer
 * Extended for Responses API with reasoning and native tools
 * Types aligned with OpenAI SDK ResponseStreamEvent
 */
export type AIStreamEvent =
    // Text streaming
    | { type: 'text-delta'; delta: string }
    | { type: 'text-done'; text: string }
    
    // Reasoning/Thinking (for o-series and GPT-5 with reasoning)
    // Note: OpenAI now uses reasoning_summary instead of raw reasoning
    | { type: 'reasoning-summary-delta'; delta: string; summaryIndex: number }
    | { type: 'reasoning-summary-done'; text: string; summaryIndex: number }
    
    // Function tool calls (custom tools like spreadsheet operations)
    | { type: 'tool-call-start'; toolCallId: string; toolName: string; args?: Record<string, unknown> }
    | { type: 'tool-call-delta'; toolCallId: string; argsDelta: string }
    | { type: 'tool-call-done'; toolCallId: string; toolName: string; args: unknown }
    | { type: 'tool-result'; toolCallId: string; toolName: string; result: unknown; success: boolean }
    
    // Native tool events (web search, code interpreter, file search)
    | { type: 'web-search-start'; searchId: string; action?: 'search' | 'open_page' | 'find_in_page'; query?: string; domains?: string[]; url?: string }
    | { type: 'web-search-searching'; searchId: string; action?: 'search' | 'open_page' | 'find_in_page'; query?: string; domains?: string[]; url?: string }
    | { type: 'web-search-done'; searchId: string; action?: 'search' | 'open_page' | 'find_in_page'; query?: string; domains?: string[]; url?: string; sources?: Array<{ url: string; title?: string }> }
    | { type: 'annotations'; annotations: Annotation[] }
    | { type: 'code-interpreter-start'; executionId: string }
    | { type: 'code-interpreter-interpreting'; executionId: string }
    | { type: 'code-interpreter-code-delta'; executionId: string; delta: string }
    | { type: 'code-interpreter-code-done'; executionId: string; code: string }
    | { type: 'code-interpreter-done'; executionId: string; output: string }
    | { type: 'suggestions'; suggestions: string[] }
    | { type: 'file-search-start'; searchId: string }
    | { type: 'file-search-searching'; searchId: string }
    | { type: 'file-search-done'; searchId: string; results?: unknown }

    // Document citations (for local RAG with non-OpenAI providers)
    | { type: 'document_citations'; citations: Array<{
        type: 'document_citation'
        id: number
        filename: string
        pageNumber: number | null
        text: string
        marker?: string
    }> }

    // Approval flow (for human-in-the-loop)
    | { type: 'tool-approval-request'; toolCallId: string; toolName: string; args: unknown }
    | { type: 'tool-approval-response'; toolCallId: string; approved: boolean; message?: string }
    
    // Rate limit warnings (provider quota approaching limits)
    | { type: 'rate-limit-warning'; provider: string; message: string; usagePercent: number; remainingTokens: number; dailyLimit: number }

    // Groq per-model usage (emitted after every Groq request)
    | { type: 'groq-model-usage'; models: Array<{ model: string; tpdUsed: number; tpdLimit: number; tpmPct: number }> }

    // Context compaction events
    | { type: 'compaction-start' }
    | { type: 'compaction-done'; summary: string; compactedMessages: number }

    // Step and completion events
    | { type: 'step-complete'; stepNumber: number; hasMoreSteps: boolean }
    | { type: 'finish'; usage?: { promptTokens: number; completionTokens: number; reasoningTokens?: number }; totalSteps: number; responseId?: string }
    | { type: 'error'; error: string }

// ============================================================================
// Tool Approval Types
// ============================================================================

export type ToolApprovalBehavior = 'auto' | 'manual' | 'ask'

export interface ToolApprovalConfig {
    /** Default behavior for tools not in the list */
    defaultBehavior: ToolApprovalBehavior
    /** Per-tool behavior overrides */
    toolBehaviors: Record<string, ToolApprovalBehavior>
}

export const DEFAULT_TOOL_APPROVAL_CONFIG: ToolApprovalConfig = {
    defaultBehavior: 'auto',
    toolBehaviors: {
        // Spreadsheet tools - auto approve
        create_spreadsheet: 'auto',
        update_cells: 'auto',
        insert_formula: 'auto',
        format_cells: 'auto',
        merge_cells: 'auto',
        set_column_width: 'auto',
        set_row_height: 'auto',
        add_row: 'auto',
        delete_row: 'ask',
        get_spreadsheet_summary: 'auto',
        clear_range: 'ask',
        delete_column: 'ask',
        confirm_action: 'ask',
        // Native tools - auto approve
        web_search: 'auto',
        code_interpreter: 'auto',
        file_search: 'auto',
        // Legacy web tools
        fetch_url: 'auto',
        // Document tools
        create_document: 'auto',
        insert_text: 'auto',
        replace_document_content: 'auto',
        get_document_content: 'auto'
    }
}

/**
 * Build a set of tools that require explicit approval (non-auto).
 */
export function getToolsRequiringApproval(
    config: ToolApprovalConfig
): Set<string> {
    const tools = new Set<string>()

    if (config.defaultBehavior !== 'auto') {
        for (const [tool, behavior] of Object.entries(config.toolBehaviors)) {
            if (behavior !== 'auto') {
                tools.add(tool)
            }
        }
        return tools
    }

    for (const [tool, behavior] of Object.entries(config.toolBehaviors)) {
        if (behavior !== 'auto') {
            tools.add(tool)
        }
    }

    return tools
}

// ============================================================================
// Reasoning Configuration
// ============================================================================

export interface ReasoningConfig {
    /** Reasoning effort level */
    effort: ReasoningEffort
    /** Summary level for reasoning output */
    summary?: ReasoningSummary
    /** Maximum reasoning tokens (for cost control) */
    maxReasoningTokens?: number
}

export const DEFAULT_REASONING_CONFIG: ReasoningConfig = {
    effort: 'low',
    summary: 'auto'
}

// ============================================================================
// Native Tool Configuration
// ============================================================================

export interface NativeToolsConfig {
    /** Enable web search tool */
    webSearch?: boolean | { searchContextSize?: 'low' | 'medium' | 'high' }
    /** Enable code interpreter */
    codeInterpreter?: boolean | { containerType?: 'auto' | 'python' | 'javascript' }
    /** Enable file search */
    fileSearch?: boolean | { vectorStoreIds?: string[]; maxResults?: number }
}

export const DEFAULT_NATIVE_TOOLS_CONFIG: NativeToolsConfig = {
    webSearch: { searchContextSize: 'medium' },
    codeInterpreter: false,
    fileSearch: false
}

// ============================================================================
// Cost Optimization Configuration
// ============================================================================

/**
 * Configuration for cost optimization strategies
 * @see https://platform.openai.com/docs/guides/cost-optimization
 */
export interface CostOptimizationConfig {
    /** 
     * Maximum output tokens (controls response length and cost)
     * Lower values = less output = lower cost
     */
    maxOutputTokens?: number
    
    /**
     * Use flex processing for 50% cost savings
     * Trade-off: Slower response times, may return 429 if busy
     * Best for: Non-urgent tasks, batch processing, evaluations
     * @see https://platform.openai.com/docs/guides/flex-processing
     */
    useFlex?: boolean
    
    /**
     * Truncation strategy for context window management
     * - 'auto': Automatically truncate oldest messages if context exceeds limit
     * - 'disabled': Return error if context exceeds limit
     */
    truncation?: {
        type: 'auto' | 'disabled'
    }

    /**
     * Prompt caching configuration (improves latency/cost on repeated prefixes)
     * @see https://platform.openai.com/docs/guides/prompt-caching
     */
    promptCacheKey?: string
    promptCacheRetention?: 'in_memory' | '24h'
}

export const DEFAULT_COST_OPTIMIZATION_CONFIG: CostOptimizationConfig = {
    maxOutputTokens: undefined, // No limit by default
    useFlex: false, // Standard processing by default
    truncation: { type: 'auto' }, // Auto-truncate for better UX
    promptCacheKey: undefined,
    promptCacheRetention: undefined
}

/**
 * Service tier options for OpenAI API
 * @see https://platform.openai.com/docs/guides/flex-processing
 */
export type ServiceTier = 'auto' | 'flex'

// ============================================================================
// Zod Schemas for Validation
// ============================================================================

export const AIProviderSchema = z.enum(['openai', 'chatgpt-plus', 'zai', 'claude', 'cerebras', 'groq', 'ollama'])

export const ReasoningEffortSchema = z.enum(['low', 'medium', 'high'])

export const ReasoningSummarySchema = z.enum(['auto', 'concise', 'detailed'])

export const ModelIdSchema = z.string().refine(
    (id) => id in AI_MODELS || id.startsWith('ollama:'),
    { message: 'Invalid model ID' }
)

export const ChatMessageSchema = z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string()
})

export const ImageAttachmentSchema = z.object({
    type: z.literal('image'),
    data: z.string(),
    mediaType: z.string()
})

export const ReasoningConfigSchema = z.object({
    effort: ReasoningEffortSchema,
    summary: ReasoningSummarySchema.optional(),
    maxReasoningTokens: z.number().optional()
})

export const NativeToolsConfigSchema = z.object({
    webSearch: z.union([
        z.boolean(),
        z.object({ searchContextSize: z.enum(['low', 'medium', 'high']).optional() })
    ]).optional(),
    codeInterpreter: z.union([
        z.boolean(),
        z.object({ containerType: z.enum(['auto', 'python', 'javascript']).optional() })
    ]).optional(),
    fileSearch: z.union([
        z.boolean(),
        z.object({ 
            vectorStoreIds: z.array(z.string()).optional(),
            maxResults: z.number().optional()
        })
    ]).optional()
})

export const AIChatInputSchema = z.object({
    chatId: z.string().uuid(),
    prompt: z.string(),
    mode: z.enum(['plan', 'agent']).default('agent'),
    provider: AIProviderSchema.default('openai'),
    apiKey: z.string(),
    model: z.string().optional(),
    messages: z.array(ChatMessageSchema).optional(),
    images: z.array(ImageAttachmentSchema).optional(),
    // New fields for Responses API
    reasoning: ReasoningConfigSchema.optional(),
    nativeTools: NativeToolsConfigSchema.optional(),
    previousResponseId: z.string().optional(),
    /** Instant / Thinking / Auto (solo GPT-5.2) */
    responseMode: z.enum(['instant', 'thinking', 'auto']).optional(),
    optimization: z.object({
        maxOutputTokens: z.number().optional(),
        useFlex: z.boolean().optional(),
        truncation: z.object({
            type: z.enum(['auto', 'disabled']).optional()
        }).optional(),
        promptCacheKey: z.string().optional(),
        promptCacheRetention: z.enum(['in_memory', '24h']).optional()
    }).optional()
})

export type AIChatInput = z.infer<typeof AIChatInputSchema>

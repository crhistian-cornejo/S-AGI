import { useState, useRef, useCallback, useEffect } from 'react'

interface UseSmoothStreamOptions {
    /** Delay between releasing chunks in ms (default: 32) */
    delayMs?: number
    /** Chunking mode: 'word' splits on spaces, 'char' streams character by character */
    chunking?: 'word' | 'char'
    /** Initial delay before starting to display text (allows shimmer to show) */
    initialDelayMs?: number
}

/** Releases one or more words, including a finished tail that has no trailing space. */
export function takeWordChunk(remaining: string, wordsPerTick: number, streaming: boolean) {
    let taken = ''
    let rest = remaining
    for (let i = 0; i < wordsPerTick && rest.length > 0; i++) {
        const spaceIndex = rest.search(/\s/)
        if (spaceIndex === -1) {
            if (rest.length > 24 && streaming) {
                taken += rest.slice(0, 12)
                rest = rest.slice(12)
            } else {
                taken += rest
                rest = ''
            }
            break
        }
        taken += rest.slice(0, spaceIndex + 1)
        rest = rest.slice(spaceIndex + 1)
    }
    return taken
}

function prefersReducedMotion() {
    return typeof window !== 'undefined'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Buffers incoming text and releases it one word at a time.
 * finishStream waits until the words on screen catch the buffer.
 * stopStream flushes immediately (abort).
 */
export function useSmoothStream(options: UseSmoothStreamOptions = {}) {
    const { delayMs = 32, chunking = 'word', initialDelayMs = 0 } = options

    const [displayText, setDisplayText] = useState('')
    const bufferRef = useRef('')
    const displayedRef = useRef('')
    const isStreamingRef = useRef(false)
    const rafRef = useRef<number | null>(null)
    const lastUpdateRef = useRef(0)
    const streamStartTimeRef = useRef(0)
    const waitersRef = useRef<Array<() => void>>([])

    const settleWaiters = useCallback(() => {
        if (bufferRef.current.length > displayedRef.current.length) return
        const waiters = waitersRef.current
        waitersRef.current = []
        waiters.forEach((resolve) => resolve())
    }, [])

    const appendToBuffer = useCallback((delta: string) => {
        if (!delta) return
        bufferRef.current += delta
    }, [])

    const ensureBuffer = useCallback((full: string) => {
        if (!full) return
        if (full.startsWith(bufferRef.current)) {
            bufferRef.current = full
            return
        }
        if (full.length > bufferRef.current.length) {
            bufferRef.current = full
            if (!full.startsWith(displayedRef.current)) {
                displayedRef.current = ''
            }
        }
    }, [])

    const processBuffer = useCallback(() => {
        const now = performance.now()
        const reduced = prefersReducedMotion()

        if (!reduced && now - streamStartTimeRef.current < initialDelayMs) {
            rafRef.current = requestAnimationFrame(processBuffer)
            return
        }

        const pace = reduced ? 0 : delayMs
        if (now - lastUpdateRef.current < pace) {
            rafRef.current = requestAnimationFrame(processBuffer)
            return
        }

        const buffer = bufferRef.current
        const displayed = displayedRef.current

        if (buffer.length <= displayed.length) {
            settleWaiters()
            if (isStreamingRef.current) {
                rafRef.current = requestAnimationFrame(processBuffer)
            } else {
                rafRef.current = null
            }
            return
        }

        const remaining = buffer.slice(displayed.length)
        let chunkToAdd = ''

        if (reduced) {
            chunkToAdd = remaining
        } else if (chunking === 'word') {
            const backlog = remaining.split(/\s+/).filter(Boolean).length
            const wordsPerTick = !isStreamingRef.current && backlog > 24 ? 4 : 1
            chunkToAdd = takeWordChunk(remaining, wordsPerTick, isStreamingRef.current)
        } else {
            chunkToAdd = remaining.slice(0, 3)
        }

        if (chunkToAdd) {
            displayedRef.current += chunkToAdd
            setDisplayText(displayedRef.current)
            lastUpdateRef.current = now
        }

        if (displayedRef.current.length >= bufferRef.current.length) {
            settleWaiters()
        }

        if (isStreamingRef.current || bufferRef.current.length > displayedRef.current.length) {
            rafRef.current = requestAnimationFrame(processBuffer)
        } else {
            rafRef.current = null
        }
    }, [delayMs, chunking, initialDelayMs, settleWaiters])

    const kick = useCallback(() => {
        if (rafRef.current == null) {
            rafRef.current = requestAnimationFrame(processBuffer)
        }
    }, [processBuffer])

    const startStream = useCallback(() => {
        isStreamingRef.current = true
        bufferRef.current = ''
        displayedRef.current = ''
        setDisplayText('')
        lastUpdateRef.current = 0
        streamStartTimeRef.current = performance.now()
        waitersRef.current = []
        if (rafRef.current) cancelAnimationFrame(rafRef.current)
        rafRef.current = requestAnimationFrame(processBuffer)
    }, [processBuffer])

    const stopStream = useCallback(() => {
        isStreamingRef.current = false
        if (bufferRef.current.length > displayedRef.current.length) {
            displayedRef.current = bufferRef.current
            setDisplayText(bufferRef.current)
        }
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current)
            rafRef.current = null
        }
        settleWaiters()
    }, [settleWaiters])

    const finishStream = useCallback(() => {
        isStreamingRef.current = false
        kick()
        return new Promise<void>((resolve) => {
            if (displayedRef.current.length >= bufferRef.current.length) {
                resolve()
                return
            }
            waitersRef.current.push(resolve)
        })
    }, [kick])

    const reset = useCallback(() => {
        isStreamingRef.current = false
        bufferRef.current = ''
        displayedRef.current = ''
        setDisplayText('')
        waitersRef.current = []
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current)
            rafRef.current = null
        }
    }, [])

    useEffect(() => {
        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current)
        }
    }, [])

    return {
        displayText,
        appendToBuffer,
        ensureBuffer,
        startStream,
        stopStream,
        finishStream,
        reset,
        getFullText: () => bufferRef.current,
    }
}

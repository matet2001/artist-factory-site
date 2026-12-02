'use client'

import type { ApiErrorBody } from '@/lib/api-errors'
import { rooms } from '@/lib/rooms'
import { useTranslations } from 'next-intl'
import { useCallback, useMemo } from 'react'

/**
 * An error whose message is already translated and safe to put in a toast.
 *
 * Throw this from a failed fetch; in the `catch`, show `error.message` only for
 * this class and a translated fallback for anything else — a network failure
 * surfaces as a `TypeError` with English text from the browser.
 */
export class LocalizedError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'LocalizedError'
    }
}

/** Reads an error response body without throwing on an empty or non-JSON body. */
export async function readApiError(response: Response): Promise<ApiErrorBody> {
    try {
        const body = await response.json()
        return body && typeof body === 'object' ? (body as ApiErrorBody) : {}
    } catch {
        return {}
    }
}

/**
 * Turns API failures into messages in the visitor's language.
 *
 * - `fromResponse(body, fallback?)` reads the body's `code`; an unknown or
 *   missing code falls back to `fallback` (or a generic message), never to the
 *   server's English `error` text.
 * - `fromError(error, fallback?)` is for a `catch`: a `LocalizedError` keeps its
 *   message, a failed fetch becomes the network message, anything else the
 *   fallback.
 */
export function useApiErrors() {
    const t = useTranslations('API_ERRORS')
    const tRooms = useTranslations('ROOMS')

    const fromResponse = useCallback(
        (body: ApiErrorBody | null | undefined, fallback?: string): string => {
            const code = body?.code
            // The key is only known at runtime, so it goes past next-intl's key typing.
            const key = code as Parameters<typeof t>[0]

            if (code && t.has(key)) {
                const room = rooms.find((r) => r.id === body?.roomId)
                const roomKey = room?.name as Parameters<typeof tRooms>[0] | undefined
                return t(key, {
                    room: roomKey ? tRooms(roomKey) : (body?.roomId ?? ''),
                    time: body?.time !== undefined ? `${body.time}:00` : '',
                })
            }

            return fallback ?? t('GENERIC')
        },
        [t, tRooms]
    )

    const fromError = useCallback(
        (error: unknown, fallback?: string): string => {
            if (error instanceof LocalizedError) return error.message
            // fetch() rejects with a TypeError when the request never got an answer.
            if (error instanceof TypeError) return t('NETWORK')
            return fallback ?? t('GENERIC')
        },
        [t]
    )

    return useMemo(
        () => ({ fromResponse, fromError, title: t('TITLE') }),
        [fromResponse, fromError, t]
    )
}

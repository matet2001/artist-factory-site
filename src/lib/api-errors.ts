/**
 * Stable error codes the API sends next to its English `error` text.
 *
 * `error` stays for logs and for anyone reading the network tab; the UI must
 * never show it, because it is not translated. The client turns `code` into a
 * message from the `API_ERRORS` namespace (see `useApiErrorMessage`), so every
 * code listed here needs a key there in both message files.
 *
 * Codes ending in `_AT` come with `roomId` and `time` in the response body and
 * name the slot in the message.
 */
export type ApiErrorCode =
    | 'GENERIC'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'INVALID_REQUEST'
    | 'SLOT_TAKEN'
    | 'SLOT_TAKEN_AT'
    | 'SLOT_HELD_AT'
    | 'STUDIO_CLOSED'
    | 'ROOM_NOT_FOUND'
    | 'USER_NOT_FOUND'
    | 'BOOKING_NOT_FOUND'
    | 'BOOKING_CHANGED'
    | 'CANCEL_TOO_LATE'
    | 'ONLY_VERIFIED_CANCELLABLE'
    | 'ONLY_PLANNED_DELETABLE'
    | 'INVALID_MINUTE'
    | 'NAME_REQUIRED'
    | 'EMAIL_REQUIRED'
    | 'LINK_INVALID'
    | 'LINK_EXPIRED'

export interface ApiErrorBody {
    error?: string
    code?: ApiErrorCode
    roomId?: string
    time?: number
}

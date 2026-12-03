/**
 * Days the studio is closed, both ends included, as 'YYYY-MM-DD' keys. The sign
 * in the calendar spells these dates out too: see BOOKING.CLOSURE in messages/.
 */
const CLOSURE = { from: '2026-12-31', to: '2027-01-08' }

/** `dateKey` is a calendar day as produced by `toDateKey` / `toLocalDateKey`. */
export function isClosedDay(dateKey: string): boolean {
    return dateKey >= CLOSURE.from && dateKey <= CLOSURE.to
}

/** The announcement runs from now until the studio reopens. */
export function isClosureAnnounced(todayKey: string): boolean {
    return todayKey <= CLOSURE.to
}

import { authOptions } from '@/../auth'
import { revalidateBookings } from '@/lib/booking-cache'
import { plannedHoldCutoff } from '@/lib/booking-utils'
import prisma from '@/lib/prisma'
import { cleanName } from '@/lib/similar-users'
import type { ApiErrorCode } from '@/lib/api-errors'
import { BookingStatus, Prisma } from '@prisma/client'
import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'

/** A slot problem the admin can act on, reported with the room and hour it is about. */
class SlotError extends Error {
    constructor(
        readonly code: Extract<ApiErrorCode, 'SLOT_TAKEN_AT' | 'SLOT_HELD_AT' | 'ROOM_NOT_FOUND'>,
        readonly roomId: string,
        readonly time: number
    ) {
        super(`${code}: ${roomId} at ${time}:00`)
        this.name = 'SlotError'
    }
}

class UserNotFoundError extends Error {
    constructor() {
        super('User not found')
        this.name = 'UserNotFoundError'
    }
}

export async function POST(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions)

        // Check if user is admin
        if (!session?.user?.isAdmin) {
            return NextResponse.json(
                { error: 'Unauthorized', code: 'UNAUTHORIZED' },
                { status: 401 }
            )
        }

        const body = await request.json()
        const { note, bookings, userId } = body
        // "Kovács Greg" and "Kovács Greg " must not become two customers.
        const name = typeof body.name === 'string' ? cleanName(body.name) : ''
        const bandName = typeof body.bandName === 'string' ? cleanName(body.bandName) : undefined

        if (!name || !bookings || !Array.isArray(bookings) || bookings.length === 0) {
            return NextResponse.json(
                { error: 'Invalid request data', code: 'INVALID_REQUEST' },
                { status: 400 }
            )
        }

        const holdCutoff = plannedHoldCutoff()

        // Use transaction to ensure all bookings are created or none at all
        const createdBookings = await prisma.$transaction(async (tx) => {
            let user

            // If userId is provided, use existing user
            if (userId) {
                user = await tx.user.findUnique({
                    where: { id: userId },
                })

                if (!user) {
                    throw new UserNotFoundError()
                }
            } else {
                // Create new user with placeholder email
                user = await tx.user.upsert({
                    where: { email: `${name.toLowerCase().replace(/\s+/g, '_')}@place.holder.com` },
                    update: {
                        name,
                        bandName: bandName || null,
                    },
                    create: {
                        email: `${name.toLowerCase().replace(/\s+/g, '_')}@place.holder.com`,
                        name,
                        bandName: bandName || null,
                        password: '', // Phone bookings don't need passwords
                        emailVerified: new Date(), // Auto-verify phone bookings
                    },
                })
            }

            // Create bookings sequentially within transaction
            const results = []
            for (const booking of bookings as {
                roomId: string
                date: string
                time: number
                startMinute?: number
                endMinute?: number
            }[]) {
                // Parse UTC date string (YYYY-MM-DD) and create UTC date at midnight
                // This prevents timezone conversion issues
                const bookingDate = new Date(booking.date + 'T00:00:00.000Z')

                // Check if slot is available
                const existing = await tx.booking.findUnique({
                    where: {
                        date_time_roomId: {
                            date: bookingDate,
                            time: booking.time,
                            roomId: booking.roomId,
                        },
                    },
                })

                if (existing) {
                    // The grid hides cart holds older than PLANNED_HOLD_MINUTES, so a
                    // lapsed hold looks like a free cell to staff. It no longer owns the
                    // slot (the customer route reclaims it the same way) — clear it.
                    const isLapsedHold =
                        existing.status === BookingStatus.PLANNED &&
                        existing.createdAt <= holdCutoff

                    if (isLapsedHold) {
                        await tx.booking.delete({ where: { id: existing.id } })
                    } else if (existing.status === BookingStatus.PLANNED) {
                        // A customer has this in their cart right now.
                        throw new SlotError('SLOT_HELD_AT', booking.roomId, booking.time)
                    } else {
                        throw new SlotError('SLOT_TAKEN_AT', booking.roomId, booking.time)
                    }
                }

                // Get room to validate it exists
                const room = await tx.room.findUnique({
                    where: { id: booking.roomId },
                })

                if (!room) {
                    throw new SlotError('ROOM_NOT_FOUND', booking.roomId, booking.time)
                }

                // Create the booking
                const created = await tx.booking.create({
                    data: {
                        userId: user.id,
                        roomId: booking.roomId,
                        date: bookingDate,
                        time: booking.time,
                        startMinute: booking.startMinute ?? 0,
                        endMinute: booking.endMinute ?? 0,
                        status: 'VERIFIED', // Phone bookings are immediately verified
                        verifiedAt: new Date(),
                        note: note || null, // Add admin note if provided
                        name: name, // Store name on the booking itself
                        bandName: bandName || null,
                    },
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                bandName: true,
                            },
                        },
                    },
                })

                results.push(created)
            }

            return results
        })

        // The availability grid is served from cache — let it see this.
        revalidateBookings()

        return NextResponse.json({ bookings: createdBookings }, { status: 201 })
    } catch (error) {
        if (error instanceof SlotError) {
            return NextResponse.json(
                {
                    error: error.message,
                    code: error.code,
                    roomId: error.roomId,
                    time: error.time,
                },
                { status: error.code === 'ROOM_NOT_FOUND' ? 404 : 409 }
            )
        }

        if (error instanceof UserNotFoundError) {
            return NextResponse.json(
                { error: error.message, code: 'USER_NOT_FOUND' },
                { status: 404 }
            )
        }

        // Someone else created the same slot between our check and our insert.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return NextResponse.json(
                { error: 'This time slot is already booked', code: 'SLOT_TAKEN' },
                { status: 409 }
            )
        }

        console.error('Error creating admin booking:', error)
        return NextResponse.json(
            { error: 'Failed to create booking', code: 'GENERIC' },
            { status: 500 }
        )
    }
}

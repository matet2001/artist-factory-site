import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import bcrypt from 'bcryptjs'

export async function POST(request: NextRequest) {
    try {
        const { token, password } = await request.json()

        if (!token || !password) {
            return NextResponse.json(
                { error: 'Token and password are required', code: 'INVALID_REQUEST' },
                { status: 400 }
            )
        }

        // Find the reset token
        const resetToken = await prisma.verificationToken.findUnique({
            where: { token },
        })

        if (!resetToken) {
            return NextResponse.json(
                { error: 'Invalid or expired token', code: 'LINK_INVALID' },
                { status: 400 }
            )
        }

        // Check if token is expired
        if (resetToken.expires < new Date()) {
            await prisma.verificationToken.delete({ where: { token } })
            return NextResponse.json(
                { error: 'Token has expired', code: 'LINK_EXPIRED' },
                { status: 400 }
            )
        }

        // Check if it's the right type
        if (resetToken.type !== 'PASSWORD_RESET') {
            return NextResponse.json(
                { error: 'Invalid token type', code: 'LINK_INVALID' },
                { status: 400 }
            )
        }

        // Get the user to check if this is a migration
        const user = await prisma.user.findUnique({
            where: { email: resetToken.email },
        })

        if (!user) {
            return NextResponse.json(
                { error: 'User not found', code: 'USER_NOT_FOUND' },
                { status: 404 }
            )
        }

        // Update user's password and verify email if it's a migration
        const hashedPassword = await bcrypt.hash(password, 10)
        const updateData: { password: string; emailVerified?: Date } = {
            password: hashedPassword,
        }

        // If user's email is not verified (migration), verify it now
        if (!user.emailVerified) {
            updateData.emailVerified = new Date()
        }

        await prisma.user.update({
            where: { email: resetToken.email },
            data: updateData,
        })

        // Delete the token
        await prisma.verificationToken.delete({ where: { token } })

        return NextResponse.json({
            message: 'Password reset successfully',
            emailVerified: !!updateData.emailVerified,
        })
    } catch (error) {
        console.error('Password reset error:', error)
        return NextResponse.json(
            { error: 'Failed to reset password', code: 'GENERIC' },
            { status: 500 }
        )
    }
}

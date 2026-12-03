'use client'

import { useTodayKey } from '@/components/common/today-provider'
import { isClosureAnnounced } from '@/lib/closure'
import { useTranslations } from 'next-intl'

export function ClosureNotice() {
    const t = useTranslations('BOOKING.CLOSURE')
    const today = useTodayKey()

    if (!isClosureAnnounced(today)) return null

    return (
        <div className="px-4 py-3 md:py-4 text-center text-sm md:text-base bg-red-950/60 border-b border-red-400/40">
            <span className="text-foreground/90">{t('DESC')}</span>{' '}
            <span className="font-semibold text-foreground whitespace-nowrap">{t('REOPENING')}</span>
        </div>
    )
}

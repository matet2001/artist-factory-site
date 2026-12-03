'use client'

import { useTranslations } from 'next-intl'

export function ClosureSign() {
    const t = useTranslations('BOOKING.CLOSURE')

    return (
        <div className="w-full px-4 py-5 md:py-8 text-center bg-red-950/60 border-y border-red-400/40">
            <p className="text-3xl md:text-5xl font-bold uppercase tracking-widest text-red-100">
                {t('TITLE')}
            </p>
            <p className="mt-2 md:mt-3 text-sm md:text-lg text-foreground/90">
                {t('DESC')}
            </p>
            <p className="mt-1 text-sm md:text-lg font-semibold text-foreground">
                {t('REOPENING')}
            </p>
        </div>
    )
}

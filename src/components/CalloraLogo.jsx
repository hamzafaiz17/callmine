'use client';

/** Separate light/dark artwork; CSS switches before hydration to avoid a logo flash. */
export default function CalloraLogo({ className = '', variant = 'auto' }) {
    if (variant !== 'auto') return <img src={`/branding/callora-logo-${variant === 'dark' ? 'dark' : 'light'}.svg`} alt="Callora" width="284" height="64" className={`block h-9 w-auto ${className}`} />;
    return <span className={`inline-flex shrink-0 items-center ${className}`}>
        <img src="/branding/callora-logo-light.svg" alt="Callora" width="284" height="64" className="block h-9 w-auto dark:hidden" />
        <img src="/branding/callora-logo-dark.svg" alt="Callora" width="284" height="64" className="hidden h-9 w-auto dark:block" />
    </span>;
}

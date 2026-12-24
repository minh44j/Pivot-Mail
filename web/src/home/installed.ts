/** Opened from the Home Screen or as an installed app, not in a browser tab. */
export const installed = (): boolean => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

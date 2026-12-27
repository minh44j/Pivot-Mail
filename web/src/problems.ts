/** What can be wrong while the app is open; App.tsx shows a banner or a full screen for it. */
export type Problem = 'offline' | 'syncfail' | 'ratelimit' | 'listerror' | 'expired' | 'denied'

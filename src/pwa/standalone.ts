/**
 * Opened from the home screen, not in a browser tab. `navigator.standalone` is for iOS Safari.
 * Links in emails open the browser, which does not share the login with the app.
 */
export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

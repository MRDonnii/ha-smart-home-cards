// "Only on the phone": true inside the Home Assistant companion app on a phone-sized screen. Wall screens, tablets and
// ordinary browsers are false.
export function isPhoneApp(hass, win = globalThis.window) {
  const inApp = !!(hass?.auth?.external || win?.externalApp || win?.externalAppV2 || win?.webkit?.messageHandlers?.getExternalAuth || /Home Assistant\//.test(win?.navigator?.userAgent || ""));
  const short = Math.min(Number(win?.screen?.width) || 0, Number(win?.screen?.height) || 0);
  return inApp && short > 0 && short < 600;
}

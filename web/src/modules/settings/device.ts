// Plain device name out of the browser's User-Agent. Only the common browsers
// and systems: the raw text is a hint for the person, never a security check.

export interface Device {
  browser: string | null;
  system: string | null;
}

// Order matters: most browsers also announce themselves as Chrome or Safari.
const BROWSERS: [RegExp, string][] = [
  [/\bEdg(e|A|iOS)?\//, "Edge"],
  [/\b(OPR|OPiOS|OPT)\//, "Opera"],
  [/\bSamsungBrowser\//, "Samsung Internet"],
  [/\b(Firefox|FxiOS)\//, "Firefox"],
  [/\b(Chrome|CriOS)\//, "Chrome"],
  [/\bVersion\/.*\bSafari\//, "Safari"],
];

// Android also says Linux, and the iPhone says "like Mac OS X".
const SYSTEMS: [RegExp, string][] = [
  [/\bAndroid\b/, "Android"],
  [/\biPhone\b/, "iPhone"],
  [/\biPad\b/, "iPad"],
  [/\bWindows\b/, "Windows"],
  [/\bCrOS\b/, "ChromeOS"],
  [/\bMac OS X\b/, "macOS"],
  [/\bLinux\b/, "Linux"],
];

const match = (names: [RegExp, string][], text: string) => names.find(([pattern]) => pattern.test(text))?.[1] ?? null;

export function parseDevice(userAgent: string | null): Device {
  return { browser: match(BROWSERS, userAgent ?? ""), system: match(SYSTEMS, userAgent ?? "") };
}

// Regenerates the images of the user guide (TASK-755b). Run it after a screen changes:
//
//   npm run guide:screenshots              every area
//   npm run guide:screenshots -- emergency only the areas named
//
// Needs Docker with the `kindcaresenior-api` image and `api/vendor` installed
// (`docker compose up -d --build` leaves both ready). It uses its own API,
// database and web server, never the ones of the local environment.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { ADMIN_EMAIL, PASSWORD, startStack, stopStack } from "./guide-stack.mjs";

const WEB_PORT = 5755;
const WEB_URL = `http://localhost:${WEB_PORT}`;
const ASSETS = new URL("../src/modules/help/assets/", import.meta.url);
const MAX_BYTES = 150 * 1024;

const SCREENS = {
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

// Accounts created by GuideScreenshotsSeeder.
const ACCOUNTS = {
  admin: ADMIN_EMAIL,
  head_nurse: "head_nurse1@example.com",
  nurse: "nurse2@example.com",
  caregiver: "caregiver3@example.com",
  nutritionist: "nutritionist6@example.com",
  kitchen: "kitchen8@example.com",
};

const shot = (file, screen, role, path, prepare) => ({ file, screen, role, path, prepare });

const SHOTS = [
  shot("getting-started/login", "desktop", null, "/login"),
  shot("getting-started/dashboard", "desktop", "nurse", "/dashboard"),
  shot("getting-started/mobile-menu", "mobile", "caregiver", "/dashboard", (page) => page.locator("[data-test='bottom-nav-more']").click()),
  shot("getting-started/settings", "desktop", "nurse", "/configuracoes"),
  shot("residents/list", "desktop", "nurse", "/residentes"),
  shot("residents/detail", "desktop", "nurse", "/residentes/1"),
  shot("residents/daily-evolution", "mobile", "caregiver", "/evolucoes"),
  shot("medications/schedule", "mobile", "caregiver", "/medicamentos/agenda", async (page) => {
    // Doses still to be checked, which start below the first screen of a phone.
    await page.getByRole("button", { name: "Atrasadas", exact: true }).click();
    await page.waitForLoadState("networkidle");
    await page.getByRole("heading", { name: "Agendamentos do dia" }).evaluate((heading) => {
      heading.style.scrollMarginTop = "96px";
      heading.scrollIntoView();
    });
  }),
  shot("medications/prescription", "desktop", "nurse", "/medicamentos/agendamento/novo"),
  shot("medications/pharmacy", "desktop", "nurse", "/medicamentos/farmacia"),
  shot("medications/stock-entry", "desktop", "nurse", "/medicamentos/entrada-estoque"),
  shot("nutrition/dashboard", "desktop", "nutritionist", "/nutrition/dashboard"),
  shot("nutrition/clinical", "desktop", "nutritionist", "/nutrition/clinical"),
  shot("nutrition/kitchen", "desktop", "kitchen", "/nutrition/kitchen"),
  shot("nutrition/intake", "mobile", "caregiver", "/nutrition/caregiver"),
  shot("emergency/sos", "mobile", "caregiver", "/sos"),
  shot("emergency/contacts", "desktop", "head_nurse", "/sos/contatos"),
  shot("emergency/on-call", "desktop", "head_nurse", "/sos/plantoes"),
  shot("team/employees", "desktop", "admin", "/funcionarios"),
  shot("team/users", "desktop", "admin", "/usuarios"),
  shot("team/weekly-schedule", "desktop", "admin", "/escalas/2"),
  shot("team/wings", "desktop", "admin", "/alas"),
  shot("reports/hub", "desktop", "nurse", "/reports"),
  shot("reports/occupancy", "desktop", "nurse", "/reports/occupancy"),
];

async function signIn(apiUrl, email) {
  const response = await fetch(`${apiUrl}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const body = await response.json();
  const token = body.token ?? body.data?.token;
  if (!token) throw new Error(`Could not sign in as ${email}: HTTP ${response.status}`);
  return token;
}

// Playwright only writes PNG and JPEG; the browser itself converts to WebP.
async function toWebp(page, png) {
  const base64 = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.85).split(",")[1];
  }, png.toString("base64"));
  return Buffer.from(base64, "base64");
}

async function capture(browser, tokens, { file, screen, role, path, prepare }) {
  const context = await browser.newContext({
    ...SCREENS[screen], baseURL: WEB_URL, locale: "pt-BR", timezoneId: "America/Sao_Paulo", reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 400) problems.push(`HTTP ${response.status()} ${response.url()}`);
    });
    if (role) await page.addInitScript((token) => localStorage.setItem("token", token), tokens[role]);

    await page.goto(path, { waitUntil: "networkidle" });
    await prepare?.(page);
    // A pulse inside a button or a link is decoration, not a loading placeholder.
    await page.waitForFunction(
      () => !document.querySelector("[aria-busy='true'], .animate-pulse:not(button, a, button *, a *), .animate-spin"),
      undefined,
      { timeout: 15_000 },
    ).catch(() => problems.push("still loading"));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);

    if (new URL(page.url()).pathname !== path) problems.push(`redirected to ${page.url()}`);
    const text = await page.locator("body").innerText();
    const forbidden = text.match(/indispon[ií]vel|carregando|não foi possível|não tem permissão|\bTASK\b|\bteste?\b/i);
    if (forbidden) problems.push(`shows "${forbidden[0]}"`);

    const image = await toWebp(page, await page.screenshot({ animations: "disabled" }));
    if (image.length > MAX_BYTES) problems.push(`${Math.round(image.length / 1024)} KB, over the limit`);
    return { file, image, problems };
  } finally {
    await context.close();
  }
}

const areas = process.argv.slice(2);
const shots = SHOTS.filter(({ file }) => areas.length === 0 || areas.includes(file.split("/")[0]));
if (shots.length === 0) throw new Error(`No screenshots for: ${areas.join(", ")}`);

let web;
let browser;
for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]]) {
  process.once(signal, () => {
    stopStack();
    process.exit(code);
  });
}

try {
  console.log("Starting the disposable API and database…");
  const apiUrl = await startStack();
  // Takes precedence over web/.env.
  process.env.VITE_API_URL = apiUrl;
  web = await createServer({
    root: fileURLToPath(new URL("..", import.meta.url)),
    cacheDir: "node_modules/.vite-guide",
    logLevel: "error",
    server: { port: WEB_PORT, strictPort: true, hmr: false },
  });
  await web.listen();

  const tokens = {};
  for (const role of new Set(shots.map((item) => item.role).filter(Boolean))) tokens[role] = await signIn(apiUrl, ACCOUNTS[role]);

  // The language of the native date fields comes from the browser, not from the page.
  browser = await chromium.launch({ channel: "chromium", args: ["--lang=pt-BR"], env: { ...process.env, LANGUAGE: "pt_BR" } });
  const results = [];
  for (const item of shots) {
    const result = await capture(browser, tokens, item);
    results.push(result);
    console.log(`${result.problems.length ? "✗" : "✓"} ${item.file} (${Math.round(result.image.length / 1024)} KB)`);
    for (const problem of result.problems) console.log(`    ${problem}`);
  }

  for (const { file, image, problems } of results) {
    if (problems.length) {
      process.exitCode = 1;
      continue; // Keeps the previous image.
    }
    const target = fileURLToPath(new URL(`${file}.webp`, ASSETS));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, image);
  }
} finally {
  await browser?.close();
  await web?.close();
  stopStack();
}

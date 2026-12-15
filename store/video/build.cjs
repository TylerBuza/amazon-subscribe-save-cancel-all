// Usage: node store/video/build.cjs [--proof DIRECTORY]
// Requires Chrome, playwright-core, and FFmpeg. Never connects to a user's browser.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const root = path.resolve(__dirname, "../..");
const file = name => path.join(root, name);
const fps = 60, framesPerBeat = 32, beats = 56;
const png = buffer => "data:image/png;base64," + buffer.toString("base64");

// Exercise the packaged UI and its message handlers against an in-memory list.
// Each shot includes the actual control bounds so the cursor follows the UI.
async function capture(browser) {
  const ctx = await browser.newContext({
    viewport: {width: 480, height: 690}, deviceScaleFactor: 3, locale: "en-US",
    serviceWorkers: "block",
  });
  const routes = {
    "/reminder": "store/gallery-fixture.html",
    "/reminder.js": "reminder.js",
    "/screenshots/popup.png": "screenshots/popup.png",
    "/popup": "popup.html",
  };
  await ctx.route("**/*", async route => {
    const url = new URL(route.request().url());
    const local = routes[url.pathname];
    if (url.origin !== "http://127.0.0.1" || !local) return route.abort();
    // Delay popup startup until its local tab and storage are ready.
    if (url.pathname === "/popup") return route.fulfill({contentType: "text/html; charset=utf-8",
      body: (await fs.readFile(file(local), "utf8")).replace('<script src="popup.js"></script>', "")});
    return route.fulfill({path: file(local)});
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", error => console.error(error));
  const shots = {};
  async function shoot(name, subject, controls = {}) {
    await page.mouse.move(470, 680);
    await page.evaluate(() => document.fonts.ready);
    const box = await subject.boundingBox();
    const rects = {};
    for (const [key, el] of Object.entries(controls)) {
      const b = await el.boundingBox();
      rects[key] = {x: b.x - box.x, y: b.y - box.y, w: b.width, h: b.height};
    }
    const image = await subject.screenshot({animations: "disabled", omitBackground: true});
    shots[name] = {src: png(image), w: box.width, h: box.height, rects};
  }
  await page.goto("http://127.0.0.1/reminder");
  const reminder = page.locator("#sns-shipping-reminder-host");
  const card = reminder.locator(".card.in");
  async function positionReminder() {
    await card.waitFor();
    await reminder.evaluate(host => {
      host.style.cssText = "position:absolute;left:0;top:0!important;transform:none!important;";
      const card = host.shadowRoot.querySelector(".card");
      card.style.cssText = "transform:none;transition:none;box-shadow:none";
    });
  }
  await positionReminder();
  const products = await page.evaluate(async () => {
    const data = await chrome.storage.local.get();
    const source = new Image();
    source.src = "/screenshots/popup.png";
    await source.decode();
    const thumb = y => {
      const c = document.createElement("canvas");
      c.width = c.height = 48;
      c.getContext("2d").drawImage(source, 84, y, 49, 48, 0, 0, 48, 48);
      return c.toDataURL();
    };
    return [
      {id: "hydration", title: "Liquid I.V. Hydration", image: thumb(354)},
      {id: "cream", title: "Triple Paste 3X Max", image: thumb(441)},
      ...data.snsSubscriptionSnapshot.items,
    ];
  });
  assert.equal(await card.locator(".row").count(), 2);
  const keep = card.locator(".keep").last();
  await shoot("reminder", card, {keep, last: card.locator(".row").last()});
  await keep.click();
  await page.waitForFunction(() => document.querySelector("#sns-shipping-reminder-host")
    .shadowRoot.querySelectorAll(".row").length === 1);
  const kept = await page.evaluate(async () => (await chrome.storage.local.get()).snsKeptIds);
  assert.deepEqual(kept, [products[3].id]);
  // Use the next page's reminder so the heading reflects the remaining item.
  await reminder.evaluate(host => host.remove());
  await page.addScriptTag({path: file("reminder.js")});
  await positionReminder();
  assert.equal(await card.locator(".head span").innerText(), "1 item");
  await shoot("one", card);

  await page.goto("http://127.0.0.1/popup");
  await page.evaluate(products => {
    // Capture the floating panel first, then use this tab behind popup.js.
    // Its only cancellation implementation is a local promise.
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;border:none";
    document.body.append(frame);
    const tab = frame.contentWindow;
    for (const product of products) {
      const div = tab.document.createElement("div");
      div.dataset.subscriptionId = product.id;
      const img = tab.document.createElement("img");
      img.alt = product.title;
      img.src = product.image;
      div.append(img);
      tab.document.body.append(div);
    }
    const state = {snsKeptIds: []};
    const results = window.demo = {requested: []};
    let onTab, onPopup;
    tab.chrome.storage = {local: {
      async get() { return structuredClone(state); },
      async set(update) { Object.assign(state, structuredClone(update)); },
    }};
    tab.chrome.runtime = {
      onMessage: {addListener(fn) { onTab = fn; }},
      sendMessage(message) { onPopup(message); },
    };
    tab.snsCancelSubscription = id => new Promise(resolve => {
      results.requested.push(id);
      results.finish = () => resolve({ok: true});
    });
    window.chrome.runtime = {onMessage: {addListener(fn) { onPopup = fn; }}};
    window.chrome.tabs = {
      async query() { return [{id: 1, url: "https://www.amazon.com/auto-deliveries/viewsubscriptions"}]; },
      sendMessage(id, msg) { return new Promise(done => onTab(msg, {}, done)); },
      reload() {},
    };
  }, products);
  const tab = page.frames()[1];
  await tab.addScriptTag({path: file("content.js")});
  const banner = tab.locator("#sns-canceller-banner-host .card.in");
  await banner.getByText("Cancel 4 (keep 0)", {exact: true}).waitFor();
  assert.equal(await banner.locator(".srow").count(), products.length);
  await banner.evaluate(el => { el.style.cssText = "transition:none;transform:none;box-shadow:none"; });
  await shoot("banner", banner, {cancel: banner.locator("#go")});

  // Swiffer is protected by the time the shopper opens the toolbar.
  await tab.evaluate(snsKeptIds => chrome.storage.local.set({snsKeptIds}), kept);
  await page.locator("iframe").evaluate(frame => { frame.hidden = true; });
  await page.addScriptTag({path: file("popup.js")});
  const body = page.locator("body");
  const row = page.locator(".krow").first();
  const cancel = page.locator("#cancelAll");
  await page.getByText("Cancel 3, keep 1", {exact: true}).waitFor();
  await shoot("menu", body, {row, cancel});
  await row.click();
  await page.getByText("Cancel 2, keep 2", {exact: true}).waitFor();
  await shoot("kept", body, {row, cancel});
  // Animate the real progress elements' bounds at the video's frame rate.
  await page.addStyleTag({content: ".spinner,.mini-spin,.pfill{visibility:hidden}"});
  await cancel.click();
  const bar = page.locator(".pbar");
  for (const i of [1, 2]) {
    await page.waitForFunction(n => window.demo.requested.length === n, i);
    await shoot("busy" + i, body, {bar, spin: page.locator(".spinner"), mini: page.locator(".mini-spin")});
    await page.evaluate(() => window.demo.finish());
  }
  await page.locator("#summary.good").waitFor();
  assert.deepEqual(await page.evaluate(() => window.demo.requested), [products[1].id, products[2].id]);
  assert.match(await page.locator("#summary").innerText(), /Cancelled 2/);
  await shoot("done", body, {bar, summary: page.locator("#summary")});
  await ctx.close();
  for (const name of ["subscriptions", "shopping"]) {
    shots[name] = {src: png(await fs.readFile(path.join(__dirname, name + ".png")))};
  }
  shots.badge = {src: png(await fs.readFile(file("screenshots/chrome-web-store.png")))};
  return shots;
}

async function main() {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "sns-promo-"));
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: "chrome"}),
    headless: true, args: ["--disable-background-networking", "--force-color-profile=srgb"],
  });
  try {
    const shots = await capture(browser);
    const proof = ["--proof", "--stills"].includes(process.argv[2]) && process.argv[3];
    if (proof) {
      await fs.mkdir(proof, {recursive: true});
      for (const [name, {src, ...bounds}] of Object.entries(shots)) {
        console.log(name, JSON.stringify(bounds));
        await fs.writeFile(path.join(proof, `${name}.png`), Buffer.from(src.split(",")[1], "base64"));
      }
      if (process.argv[2] === "--stills") return;
    }
    const workers = await Promise.all(Array.from({length: 3}, async () => {
      const page = await browser.newPage();
      await page.addScriptTag({path: path.join(__dirname, "motion.js")});
      await page.evaluate(data => setup(data), shots);
      return async frame => {
        const data = await page.evaluate(t => draw(t), frame / framesPerBeat);
        return Buffer.from(data.split(",")[1], "base64");
      };
    }));
    if (proof) {
      for (const b of [0, 1.6, 3, 4.4, 5, 6.4, 8, 9, 10, 11.6, 12.5, 13, 13.8, 14.6, 15.6, 16.3,
        17.5, 19.95, 20.4, 22, 24, 26, 29.95, 31, 35, 37.95, 39, 41.5, 45, 49, 50, 53, 55.95]) {
        await fs.writeFile(path.join(proof, `frame-${String(Math.round(b*100)).padStart(4,"0")}.png`), await workers[0](b*framesPerBeat));
      }
      return;
    }
    const audio = path.join(tmp, "score.f32");
    await fs.writeFile(audio, require("./sound.cjs")(framesPerBeat / fps, beats));
    const out = path.join(tmp, "subscribe-save-promo.mp4");
    const encoder = spawn("ffmpeg", [
      "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "pipe:0",
      "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", audio,
      "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-g", "120",
      "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
      "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-17:TP=-1.8:LRA=8", "-ar", "48000",
      "-metadata", "title=Amazon Subscribe & Save: Cancel All & Reminders", "-metadata", "artist=Tyler Buza",
      "-movflags", "+faststart", out,
    ], {stdio: ["pipe", "ignore", "inherit"]});
    const finished = once(encoder, "close");
    try {
      const frames = beats * framesPerBeat;
      for (let i = 0; i < frames; i += workers.length) {
        const batch = await Promise.all(workers.slice(0, frames-i).map((render, j) => render(i + j)));
        for (const frame of batch) if (!encoder.stdin.write(frame)) await once(encoder.stdin, "drain");
      }
    } finally { encoder.stdin.end(); }
    if ((await finished)[0] !== 0) throw Error("FFmpeg render failed");
    await fs.copyFile(out, file("store/subscribe-save-promo.mp4"));
    console.log("Rendered store/subscribe-save-promo.mp4");
  } finally {
    await browser.close();
    await fs.rm(tmp, {recursive: true, force: true, maxRetries: 3});
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});

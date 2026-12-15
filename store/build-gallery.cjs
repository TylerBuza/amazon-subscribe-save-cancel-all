// Run with Node 18+ and Chrome. All inputs (including demo data) are local.
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const run = promisify(execFile);
const root = path.resolve(__dirname, "..");
const files = new Map([
  ["/gallery", "store/gallery.html"],
  ["/sample-reminder", "store/gallery-fixture.html"],
  ["/gp/buy/thankyou/handlers/display.html", "store/gallery-fixture.html"],
  ["/reminder.js", "reminder.js"],
  ...["overview", "panel", "popup"].map(name => [`/screenshots/${name}.png`, `screenshots/${name}.png`]),
]);
const rendered = new Set();
const server = http.createServer(async (req, res) => {
  const {pathname, searchParams} = new URL(req.url, "http://localhost");
  if (pathname === "/ready") {
    rendered.add(Number(searchParams.get("slide")));
    return res.writeHead(204).end();
  }
  const file = files.get(pathname);
  if (!file) return res.writeHead(404).end();
  try {
    const type = {".js": "text/javascript", ".html": "text/html; charset=utf-8", ".png": "image/png"}[path.extname(file)];
    const bytes = await fs.readFile(path.join(root, file));
    res.writeHead(200, {"Content-Type": type}).end(bytes);
  } catch { res.writeHead(500).end(); }
});

async function main() {
  const chrome = process.env.CHROME_PATH || (process.platform === "win32"
    ? path.join(process.env.ProgramFiles, "Google/Chrome/Application/chrome.exe") : "google-chrome");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "subscribe-save-gallery-"));
  try {
    await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
    const names = [];
    for (let i = 1; i <= 5; i++) {
      const name = `screenshot-0${i}.png`;
      const output = path.join(tmp, name);
      await run(chrome, [
        "--headless=new", "--disable-gpu", "--disable-background-networking", "--no-first-run",
        "--hide-scrollbars", "--force-device-scale-factor=1", "--lang=en-US", "--window-size=1280,800",
        `--user-data-dir=${path.join(tmp, "profile")}`, "--virtual-time-budget=4500",
        `--screenshot=${output}`, `http://127.0.0.1:${server.address().port}/gallery?slide=${i}`,
      ], {timeout: 45000, maxBuffer: 2 * 1024 * 1024});
      const png = await fs.readFile(output);
      if (!rendered.has(i)) throw Error(`${name}: the expected screenshot or notification did not load`);
      if (png.readUInt32BE(16) !== 1280 || png.readUInt32BE(20) !== 800 || png[24] !== 8 || png[25] !== 2) {
        throw Error(`${name}: expected a 1280x800 RGB PNG`);
      }
      names.push(name);
    }
    for (const name of names) await fs.copyFile(path.join(tmp, name), path.join(__dirname, name));
    console.log("Rendered and validated five 1280x800 gallery images.");
  } finally {
    server.close();
    await fs.rm(tmp, {recursive: true, force: true, maxRetries: 3});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

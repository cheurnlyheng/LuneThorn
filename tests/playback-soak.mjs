import assert from "node:assert/strict";
import { chromium } from "playwright";

const seconds = Number(process.argv[2] ?? 90);
assert(
  Number.isInteger(seconds) && seconds >= 90,
  "Pass at least 90 whole seconds",
);
process.env.PORT = "3196";
await import("./local-server.mjs");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
let failed = false;
try {
  const page = await browser.newPage({
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    isMobile: true,
  });
  page.on("pageerror", (e) => {
    failed = true;
    console.error(e.message);
  });
  await page.goto("http://127.0.0.1:3196/studio");
  await page.getByLabel("Edit Forest wind").click();
  await page.getByLabel("Stop layer after").selectOption("15");
  await page.getByRole("button", { name: "Apply changes" }).click();
  // Monitor the actual Studio sources, separate from the muted speaker output.
  await page.evaluate(() => {
    const original = AudioBufferSourceNode.prototype.start;
    const report = {
      loops: 0,
      peakLoops: 0,
      events: 0,
      lateEvents: 0,
      lastEvent: 0,
    };
    Reflect.set(window, "soak", report);
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        report.loops++;
        report.peakLoops = Math.max(report.loops, report.peakLoops);
        this.addEventListener("ended", () => report.loops--, { once: true });
      } else {
        const meter = this.context.createAnalyser();
        this.connect(meter);
        const samples = new Float32Array(meter.fftSize);
        let signal = false;
        const timer = setInterval(() => {
          meter.getFloatTimeDomainData(samples);
          if (samples.some((s) => Math.abs(s) > 0.0001)) signal = true;
        }, 150);
        this.addEventListener(
          "ended",
          () => {
            clearInterval(timer);
            if (!signal) return;
            report.events++;
            report.lastEvent = Number(this.context.currentTime.toFixed(2));
            if (args[0] > 60) report.lateEvents++;
          },
          { once: true },
        );
      }
      original.apply(this, args);
    };
  });
  const start = Date.now();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByText("Timer ended").waitFor({ timeout: 22000 });
  await page.waitForTimeout(Math.max(0, seconds * 1000 - (Date.now() - start)));
  const stats = await page.evaluate(() => Reflect.get(window, "soak"));
  console.log(browser.version(), seconds + "s", stats);
  assert.equal(stats.peakLoops, 2);
  assert.equal(stats.loops, 1);
  assert(
    stats.lateEvents > 0,
    "No completed thunder signal scheduled past 60 seconds",
  );
  assert(stats.lastEvent >= seconds - 21, "Thunder stopped early");
  assert.equal(await page.locator("article .danger").count(), 0);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  await browser.close();
  process.exit(failed ? 1 : 0);
}

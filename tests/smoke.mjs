import { preview } from "vite";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4178 } });
await mkdir(".local", { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.error(e);
});
p.setDefaultTimeout(8000);
const snap = async (name) => {
  await p.waitForTimeout(700);
  await p.screenshot({ path: ".local/" + name + ".png" });
};
const btn = (n) => p.getByRole("button", { name: n, exact: true }).click();
try {
  await p.goto(server.resolvedUrls.local[0]);
  await p.waitForSelector(".dock");
  await snap("home");
  await btn("CityWalk 探索设置");
  await snap("options");
  await p.getByText("挑战", { exact: true }).last().click();
  await snap("challenge");
  await btn("关闭");
  await btn("摇一摇探索");
  await p.waitForSelector(".result");
  await snap("result");
  await btn("收藏");
  await btn("出发");
  await btn("模拟抵达");
  await snap("arrive");
  const slider = p.getByRole("slider");
  await slider.focus();
  await p.keyboard.press("End");
  await p.waitForSelector(".dock");
  await p.reload();
  await btn("CityWalk 探索设置");
  await p.getByText("足迹", { exact: true }).last().click();
  await p.waitForSelector(".numbers");
  await snap("diary");
  assert.equal(
    await p
      .locator(".numbers b")
      .first()
      .innerText()
      .then((t) => parseInt(t)),
    1,
  );
  await p.getByText("我的", { exact: true }).last().click();
  await snap("profile");
  assert.equal(errors.length, 0);
  console.log("Demo check-in, favorites, diary and reload passed");
} catch (e) {
  await snap("fail");
  console.log(await p.locator("body").innerText());
  throw e;
} finally {
  await b.close();
  server.httpServer.close();
}

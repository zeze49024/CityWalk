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
p.setDefaultTimeout(30000);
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
  await snap("scanning");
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
  await p.getByRole("button", { name: "取消收藏" }).waitFor();
  await btn("关闭");
  await p.setViewportSize({ width: 360, height: 740 });
  await p.emulateMedia({ colorScheme: "dark" });
  await snap("night");
  await btn("CityWalk 探索设置");
  await p.getByText("盲盒探索", { exact: true }).click();
  await btn("咖啡茶饮");
  await p.getByText("挑战", { exact: true }).last().click();
  await p.getByText("限时挑战", { exact: true }).click();
  await btn("关闭");
  await btn("摇一摇探索");
  await p.getByText("一个神秘的地方").waitFor();
  await snap("blind");
  await btn("接受盲盒");
  await p.getByText(/限时挑战 ·/).waitFor();
  await p.reload();
  await btn("揭晓地点");
  await p
    .getByText(/折角咖啡|晨光咖啡/)
    .last()
    .waitFor();
  await btn("完成事件");
  await p.getByText("模拟轨迹记录").click();
  await snap("active");
  await btn("模拟抵达");
  const box = await p.getByRole("slider").boundingBox();
  await p.mouse.move(box.x + 20, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width - 4, box.y + box.height / 2, {
    steps: 12,
  });
  await p.mouse.up();
  await p.waitForSelector(".dock");
  await btn("CityWalk 探索设置");
  await p.getByText("我的", { exact: true }).last().click();
  await p.getByText(/145 XP/).waitFor();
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

// Run against the public distribution and a stubbed JS API, without a developer account or quota.
import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4196 } });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  permissions: ["geolocation"],
  geolocation: { latitude: 31.23, longitude: 121.47, accuracy: 10 },
});
page.setDefaultTimeout(15000);
try {
  await page.addInitScript(() => {
    localStorage.setItem("mapKey", "0".repeat(32));
    localStorage.setItem("deviceCode", "1".repeat(32));
    window.calls = { nearby: 0, route: 0 };
  });
  await page.route("**/*", (r) => {
    const url = new URL(r.request().url());
    if (url.hostname === "127.0.0.1") return r.continue();
    if (url.hostname !== "webapi.amap.com") return r.abort();
    return r.fulfill({
      contentType: "application/javascript",
      body: `
 class Layer{}
 const AMap=window.AMap={
 Map:class {
 constructor(el){this.el=el}
 setFitView(){} add(){} remove(){} destroy(){}
 on(name,fn){this.listener=()=>fn({lnglat:{lng:121.477,lat:31.231}});this.el.addEventListener(name,this.listener)}
 off(name){this.el.removeEventListener(name,this.listener)}
 setZoomAndCenter(z){window.zoom=z}
 },
 Marker:Layer,Circle:Layer,Polyline:Layer,
 LngLat:class{constructor(lng,lat){this.lng=lng;this.lat=lat}},
 convertFrom(coords,kind,cb){cb("complete",{locations:coords})},
 PlaceSearch:class{
 searchNearBy(term,origin,radius,cb){
 if(++window.calls.nearby>1)return cb("error","USER_DAILY_QUERY_OVER_LIMIT")
 cb("complete",{poiList:{pois:[1,2].map(i=>({id:String(i),name:"测试地点"+i,location:[121.47+i*.003,31.23]}))}})
 }},
 Walking:class{search(start,end,cb){window.calls.route++;cb("complete",{routes:[{steps:[{path:[start,end]}],distance:420,time:350}]})}}
 };
 window.___onAPILoaded();
 `,
    });
  });
  await page.goto(server.resolvedUrls.local[0]);
  const tap = (label) =>
    page.getByRole("button", { name: label, exact: true }).click();
  const draw = () =>
    page
      .locator(".dock button")
      .first()
      .filter({ hasText: "摇一摇探索" })
      .click();
  await tap("获取当前位置");
  await draw();
  await page.waitForSelector(".result");
  const first = await page.locator(".result h2").innerText();
  await tap("换一个");
  await page.waitForSelector(".result");
  assert.notEqual(await page.locator(".result h2").innerText(), first);
  assert.equal(await page.evaluate(() => calls.nearby), 1);
  assert.ok(await page.evaluate(() => zoom >= 14 && zoom <= 17));
  await tap("关闭地点");
  await draw();
  await page.getByText(/轻点地图选址/).waitFor();
  await page.locator(".atlas").click();
  await page.getByText("地图选点", { exact: true }).first().waitFor();
  await tap("出发");
  await page.getByText("高德导航", { exact: true }).first().waitFor();
  assert.deepEqual(await page.evaluate(() => calls), { nearby: 2, route: 3 });
  console.log(
    "PASS · single search, cached redraw, quota fallback, route reuse",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}

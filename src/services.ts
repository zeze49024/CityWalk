import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from "@capacitor/core";
import loader from "@amap/amap-jsapi-loader";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import {
  categories,
  distance,
  demoPlaces,
  lengthOf,
  offset,
  type Settings,
  type Point,
  type Place,
} from "./domain";

export type Fix = { lat: number; lng: number; accuracy: number; time: number };
export const native = Capacitor.isNativePlatform();
export const walk = registerPlugin<{
  addListener(
    name: "shake" | "fix",
    fn: (data: Fix) => void,
  ): Promise<PluginListenerHandle>;
  locate(): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<{ points: Point[] }>;
  status(): Promise<{ active: boolean }>;
  clear(): Promise<void>;
  navigate(opts: { url: string }): Promise<void>;
}>("Walk");
// Only the explicitly selected personal build can include a client-side security code.
const personal = import.meta.env.MODE === "personal";
const override = localStorage.getItem("mapKey") !== null;
const bundledKey = import.meta.env.VITE_AMAP_KEY ?? "";
const bundledHost = import.meta.env.VITE_AMAP_SERVICE_HOST ?? "";
const bundledCode = personal
  ? (import.meta.env.VITE_AMAP_SECURITY_CODE ?? "")
  : "";
export const hasDefault = !!(bundledKey && (bundledHost || bundledCode));
export const key = localStorage.getItem("mapKey") ?? bundledKey;
export const host = override
  ? (localStorage.getItem("service") ?? "")
  : bundledHost;
const securityCode = override
  ? (localStorage.getItem("deviceCode") ?? "")
  : bundledCode;
export const demo = !key || (!host && !securityCode);
export const direct = !host && !!securityCode;
export function restoreMap() {
  for (const name of ["mapKey", "service", "deviceCode"])
    localStorage.removeItem(name);
  location.reload();
}
export function setMap(k: string, h: string, code = "") {
  if (code) {
    if (!/^[a-f0-9]{32}$/i.test(k) || !/^[a-f0-9]{32}$/i.test(code) || h)
      throw Error("请检查 Web 端 Key 和安全密钥");
  } else if (
    k &&
    (!/^[a-z0-9]{32}$/i.test(k) ||
      !/^https:\/\/[a-z0-9.-]+(:\d+)?\/_AMapService$/i.test(h))
  )
    throw Error("请检查 Web 端 Key 和 HTTPS 安全代理地址");
  localStorage.setItem("mapKey", k);
  localStorage.setItem("service", h);
  if (code) localStorage.setItem("deviceCode", code);
  else localStorage.removeItem("deviceCode");
  location.reload();
}
export function timeout<T>(p: Promise<T>, ms = 12000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("连接超时，请检查网络和地图配置")),
      ms,
    );
    p.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
let loading: Promise<any>;
export function sdk() {
  if (!loading) {
    Object.assign(window, {
      _AMapSecurityConfig: direct
        ? { securityJsCode: securityCode }
        : { serviceHost: host },
    });
    loading = loader.load({
      key,
      version: "2.0",
      plugins: [
        "AMap.PlaceSearch",
        "AMap.Walking",
        "AMap.Riding",
        "AMap.Driving",
        "AMap.Transfer",
        "AMap.HeatMap",
      ],
    });
  }
  return timeout(loading);
}
const point = (loc: any): Point => [
  Number(loc.lng ?? loc[0]),
  Number(loc.lat ?? loc[1]),
];
export async function project(points: Point[]) {
  const A = await sdk();
  const converted: Point[] = [];
  for (let i = 0; i < points.length; i += 40) {
    const batch = points.slice(i, i + 40);
    const result = await timeout(
      new Promise<Point[]>((resolve, reject) =>
        A.convertFrom(
          batch.map((p) => new A.LngLat(...p)),
          "gps",
          (status: string, res: any) => {
            if (status !== "complete" || res.locations?.length !== batch.length)
              reject(Error("定位坐标转换失败"));
            else resolve(res.locations.map(point));
          },
        ),
      ),
    );
    converted.push(...result);
  }
  return converted;
}
const terms = [
  "公园",
  "咖啡",
  "风景名胜",
  "餐厅",
  "书店",
  "博物馆|美术馆",
  "商场|市集",
  "自然景观",
  "观景台",
  "历史街区",
  "电影院|游乐场",
];
// Reuse the current draw pool only while the user stays in the same area.
let pool:
  { center: Point; places: Place[]; at: number; choices: string } | undefined;
let quotaDay = "";
const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
const quotaMessage = "高德今日地点搜索额度已用完，可点地图选址或使用收藏";
export async function nearby(center: Point, s: Settings, redraw = false) {
  if (demo) return demoPlaces;
  const A = await sdk();
  const choices = s.filters.length ? s.filters : categories.map((_, i) => i);
  const id = [s.radius, ...choices].join(",");
  if (
    pool &&
    pool.choices === id &&
    Date.now() - pool.at < 300000 &&
    distance(pool.center, center) < 80 &&
    (redraw || choices.length === 1 || quotaDay === today()) &&
    pool.places.some((p) => distance(center, p.point) <= s.radius * 1000)
  )
    return pool.places;
  if (quotaDay === today()) throw Error(quotaMessage);
  const category = choices[Math.floor(Math.random() * choices.length)];
  const search = new A.PlaceSearch({ pageSize: 25, extensions: "all" });
  const places = await timeout(
    new Promise<Place[]>((resolve, reject) =>
      search.searchNearBy(
        terms[category],
        center,
        s.radius * 1000,
        (status: string, res: any) => {
          if (status === "no_data") return resolve([]);
          if (status !== "complete") {
            const info = typeof res === "string" ? res : JSON.stringify(res);
            if (/10044|10003|DAILY_QUERY_OVER_LIMIT/i.test(info)) {
              quotaDay = today();
              return reject(Error(quotaMessage));
            }
            return reject(
              Error("高德地点搜索失败，请检查网络和配额，或点地图选址"),
            );
          }
          const places: Place[] = [];
          for (const p of res.poiList?.pois ?? []) {
            if (!p.location || !p.id || !p.name) continue;
            const photo = p.photos?.[0]?.url;
            places.push({
              category,
              name: p.name,
              id: p.id,
              point: point(p.location),
              city: p.cityname || p.adname || "所在城市",
              address: [p.adname, p.address].filter(Boolean).join(" "),
              hours:
                p.business?.opentime_today || p.biz_ext?.open_time || undefined,
              photo:
                typeof photo === "string" && photo.startsWith("https://")
                  ? photo
                  : undefined,
            });
          }
          resolve(places);
        },
      ),
    ),
  );
  if (places.length) pool = { center, at: Date.now(), choices: id, places };
  return places;
}
export type Route = { path: Point[]; metres: number; minutes: number };
export async function route(
  from: Point,
  p: Place,
  mode: number,
): Promise<Route> {
  if (demo) {
    const path: Point[] = [
      from,
      offset(from, 0, (from[1] - p.point[1]) * 57000),
      [p.point[0], (from[1] + p.point[1]) / 2],
      p.point,
    ];
    const metres = lengthOf(path);
    return {
      path,
      metres,
      minutes: Math.max(1, Math.ceil(metres / [75, 220, 450, 300][mode])),
    };
  }
  const A = await sdk();
  const Planner = [A.Walking, A.Riding, A.Driving, A.Transfer][mode];
  const planner = new Planner(
    mode === 3 && p.category >= 0 ? { city: p.city } : {},
  );
  return timeout(
    new Promise<Route>((resolve, reject) =>
      planner.search(from, p.point, (status: string, data: any) => {
        const r = data?.routes?.[0] ?? data?.plans?.[0];
        if (status !== "complete" || !r) return reject(Error("暂无可用路线"));
        const path = (
          r.path ??
          (r.steps ?? r.rides ?? r.segments ?? []).flatMap(
            (s: any) =>
              s.path ??
              s.transit?.path ??
              s.walking?.steps?.flatMap((w: any) => w.path) ??
              [],
          )
        ).map(point);
        if (!path.length || !r.time || !r.distance)
          return reject(Error("路线信息不完整"));
        resolve({
          path,
          metres: Number(r.distance),
          minutes: Math.ceil(r.time / 60),
        });
      }),
    ),
  );
}
export async function navigate(p: Place, mode: number) {
  const url =
    "https://uri.amap.com/navigation?to=" +
    p.point.join(",") +
    "," +
    encodeURIComponent(p.name) +
    "&mode=" +
    ["walk", "ride", "car", "bus"][mode] +
    "&coordinate=gaode&callnative=1&src=CityWalk";
  if (native) await walk.navigate({ url });
  else window.open(url, "_blank", "noopener");
}
let audio: AudioContext | undefined;
export function feedback(s: Settings, lock = false) {
  if (s.vibrate && native)
    void Haptics.impact({
      style: lock ? ImpactStyle.Heavy : ImpactStyle.Light,
    }).catch(() => {});
  if (!s.sound || !window.AudioContext) return;
  // A brief filtered noise burst for scan and lock.
  const a = (audio ??= new AudioContext());
  void a.resume();
  const duration = lock ? 0.09 : 0.32;
  const buf = a.createBuffer(
    1,
    Math.floor(a.sampleRate * duration),
    a.sampleRate,
  );
  const channel = buf.getChannelData(0);
  for (let i = 0; i < channel.length; i++)
    channel[i] =
      (Math.random() - 0.5) * 0.36 * Math.sin((i / channel.length) * Math.PI);
  const src = a.createBufferSource(),
    filter = a.createBiquadFilter();
  src.buffer = buf;
  filter.type = "bandpass";
  filter.frequency.value = lock ? 2700 : 450;
  filter.frequency.exponentialRampToValueAtTime(
    lock ? 430 : 2300,
    a.currentTime + duration,
  );
  src.connect(filter).connect(a.destination);
  src.start();
}

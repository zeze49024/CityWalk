export type Point = [number, number];
export type Place = {
  id: string;
  name: string;
  point: Point;
  category: number;
  address: string;
  city: string;
  photo?: string;
  hours?: string;
};
export type Trip = {
  place: Place;
  start: Point;
  mode: number;
  blind: boolean;
  started: number;
  deadline: number;
  event?: string;
  done?: boolean;
  recording: boolean;
};
export type Visit = {
  place: Place;
  time: number;
  xp: number;
  timed: boolean;
  event?: string;
  path: Point[];
  metres: number;
  note?: string;
  photo?: Blob;
};
export type Diary = { visits: Visit[]; saved: Place[]; trip?: Trip };
export const categories = [
  "公园绿地",
  "咖啡茶饮",
  "人文景点",
  "美食餐厅",
  "书店图书馆",
  "博物艺展",
  "商场市集",
  "自然风光",
  "摄影打卡",
  "老街古巷",
  "休闲娱乐",
];
export const modes = ["步行", "骑行", "驾车", "公交"];
export const limits = [
  [0.5, 2, 5],
  [1, 5, 20],
  [3, 15, 50],
  [1, 8, 30],
];
export const events = [
  "找到一扇蓝色的窗，记住它的形状",
  "在安全的地方停下，听十秒钟城市的声音",
  "找一棵最喜欢的树，为它取个名字",
  "发现一个之前没留意的街头招牌",
  "停下脚步，数一数身边有几种颜色",
];
export const initial = {
  radius: 2,
  mode: 0,
  filters: [] as number[],
  blind: false,
  timed: false,
  event: true,
  sound: true,
  vibrate: true,
};
export type Settings = typeof initial;
export const origin: Point = [121.4737, 31.2304];
export function offset(p: Point, x: number, y: number): Point {
  return [
    p[0] + x / (111320 * Math.cos((p[1] * Math.PI) / 180)),
    p[1] - y / 111320,
  ];
}
export function delta(a: Point, b: Point): Point {
  return [
    (b[0] - a[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180),
    (a[1] - b[1]) * 111320,
  ];
}
export function distance(a: Point, b: Point) {
  return Math.hypot(...delta(a, b));
}
export function direction(a: Point, b: Point) {
  const [x, y] = delta(a, b);
  return ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
}
export const format = (m: number) =>
  m < 1000 ? Math.round(m) + " 米" : (m / 1000).toFixed(1) + " 公里";
export const lengthOf = (path: Point[]) =>
  Math.round(
    path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0),
  );
export const canCheck = (
  p: Point,
  dest: Point,
  accuracy: number,
  age: number,
) => accuracy <= 60 && age >= 0 && age <= 30000 && distance(p, dest) <= 100;
export function openNow(hours?: string, date = new Date()) {
  if (!hours || typeof hours !== "string") return undefined;
  if (/24小时/.test(hours)) return true;
  const periods = [
    ...hours.matchAll(/(\d{1,2}):(\d\d)\s*[-~至]\s*(\d{1,2}):(\d\d)/g),
  ];
  if (!periods.length || /周|星期|节假/.test(hours)) return undefined;
  const now = date.getHours() * 60 + date.getMinutes();
  return periods.some(([, a, b, c, d]) => {
    const from = +a * 60 + +b,
      to = +c * 60 + +d;
    return to <= from ? now >= from || now < to : now >= from && now < to;
  });
}
export function pick(
  pool: Place[],
  center: Point,
  settings: Settings,
  visited: string[],
  last?: string,
  rng = Math.random,
) {
  const valid = pool.filter(
    (p) =>
      distance(center, p.point) <= settings.radius * 1000 &&
      (!settings.filters.length || settings.filters.includes(p.category)),
  );
  const fresh = valid.filter((p) => p.id !== last);
  const bag = (fresh.length ? fresh : valid).map((p) => {
    const open = openNow(p.hours);
    const fraction = distance(center, p.point) / (settings.radius * 1000);
    return {
      p,
      weight:
        (visited.includes(p.id) ? 1 : 5) *
        (open === false ? 0.05 : open ? 2 : 1) *
        (1.4 - Math.abs(fraction - 0.55)),
    };
  });
  let r = rng() * bag.reduce((s, x) => s + x.weight, 0);
  return bag.find((x) => (r -= x.weight) <= 0)?.p;
}
export function stats(visits: Visit[]) {
  const xp = visits.reduce((s, v) => s + v.xp, 0),
    level = 1 + Math.floor(xp / 100);
  const title =
    level >= 50
      ? "无界漫游者"
      : level >= 30
        ? "城市旅行家"
        : level >= 20
          ? "巷弄收藏家"
          : level >= 10
            ? "城市探索家"
            : level >= 5
              ? "街角漫步者"
              : "初来乍到";
  const cities = [
    ...new Set(
      visits.filter((v) => v.place.category >= 0).map((v) => v.place.city),
    ),
  ];
  const badges: [string, boolean, string][] = [
    ["第一步", !!visits.length, "首次打卡"],
    ["寻味者", visits.some((v) => v.place.category === 3), "探索美食"],
    ["赶上了", visits.some((v) => v.timed), "完成限时挑战"],
    ["奇遇", visits.some((v) => v.event), "完成随机事件"],
    ["远行者", cities.length >= 2, "探索两座城市"],
    [
      "多面手",
      new Set(
        visits
          .filter((v) => v.place.category >= 0)
          .map((v) => v.place.category),
      ).size >= 4,
      "探索四类地点",
    ],
  ];
  return { xp, level, title, cities, badges };
}
const samples: [string, number, number, number, string][] = [
  ["青溪公园", 0, -1050, -820, "青溪路 18 号"],
  ["折角咖啡", 1, 760, -1150, "榆树街 36 号"],
  ["钟楼广场", 2, 1330, 680, "南安路 8 号"],
  ["一碗面馆", 3, -780, 990, "花市街 29 号"],
  ["小岛书店", 4, -1200, 225, "云杉街 5 号"],
  ["城市美术馆", 5, 1050, -215, "滨江大道 16 号"],
  ["花鸟集市", 6, 170, 1550, "花市街 55 号"],
  ["白鹭湾", 7, 1570, -780, "东岸步道"],
  ["望江台", 8, 440, 680, "滨河路观景平台"],
  ["长乐里", 9, -390, -1550, "长乐路 27 号"],
  ["星光影院", 10, -1460, 1450, "新城路 25 号"],
  ["晨光咖啡", 1, 280, -240, "文昌街 9 号"],
  ["梧桐花园", 0, -350, 160, "西林路 22 号"],
  ["云朵面包", 3, 185, 330, "迎春路 3 号"],
];
export const demoPlaces: Place[] = samples.map(
  ([name, category, x, y, address], i) => ({
    id: "demo" + i,
    name,
    category,
    point: offset(origin, x, y),
    address,
    city: "云川市",
  }),
);

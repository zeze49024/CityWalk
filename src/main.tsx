import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { App as Android } from "@capacitor/app";
import { get, set, update } from "idb-keyval";
import {
  GlassButton as B,
  GlassCard,
  GlassSlideToConfirm,
} from "@/components/liquid-glass";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import {
  LocateFixed,
  Heart,
  ArrowUp,
  Navigation,
  RotateCw,
  Dices,
  X,
  ChevronDown,
  Check,
  MapPin,
  Footprints,
  Smartphone,
  ChevronsUp,
} from "lucide-react";
import { Panel, primary, subtle } from "./Panels";
import { MapView } from "./MapView";
import {
  demo,
  native,
  walk,
  project,
  feedback,
  nearby,
  navigate,
  route,
  type Route,
  type Fix,
} from "./services";
import {
  initial,
  events,
  origin,
  categories,
  pick,
  format,
  canCheck,
  direction,
  distance,
  lengthOf,
  modes,
  type Settings,
  type Visit,
  type Diary,
  type Place,
  type Point,
  type Trip,
} from "./domain";
import "./style.css";

const store = demo ? "demo" : "real";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const message = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "操作失败，请重试");
function CityWalk({ data }: { data: Diary }) {
  const [book, show] = useState(data);
  const [s, config] = useState<Settings>(() => ({
    ...initial,
    ...JSON.parse(localStorage.getItem("choices") || "{}"),
  }));
  function patch(change: Partial<Settings>) {
    const next = { ...s, ...change };
    config(next);
    localStorage.setItem("choices", JSON.stringify(next));
  }
  const trip = book.trip;
  const [manual, selectPoint] = useState(false);
  const [tab, panel] = useState(-1),
    [center, focus] = useState(0);
  const [here, move] = useState<{
    point: Point;
    accuracy: number;
    time: number;
  }>({ point: origin, accuracy: demo ? 1 : Infinity, time: 0 });
  const [candidate, choose] = useState<Place>(),
    [scan, searching] = useState(false),
    [clock, tick] = useState(Date.now());
  const [path, draw] = useState<Route | null>(),
    [reveal, open] = useState(false),
    [confirm, end] = useState(false);
  const [recording, track] = useState(false),
    [busy, working] = useState(false);
  const scanning = useRef(false),
    last = useRef<string>(undefined),
    touch = useRef(0);
  const position = here.point,
    ready = demo || !!here.time,
    p = trip?.place ?? candidate;
  const blind = trip ? trip.blind : s.blind;
  const hidden = blind && !reveal;
  const mode = trip?.mode ?? s.mode;
  const metres = p ? distance(position, p.point) : 0;
  const arrived =
    p &&
    canCheck(
      position,
      p.point,
      here.accuracy,
      demo ? 0 : Math.max(0, clock - here.time),
    );
  const remaining = trip?.deadline
    ? Math.max(0, Math.ceil((trip.deadline - clock) / 1000))
    : 0;
  const saved = book.saved.some((x) => x.id === p?.id);
  async function write(fn: (old: Diary) => Diary) {
    let next: Diary;
    await update<Diary>(store, (b) => (next = fn(b ?? data)));
    show(next!);
  }
  async function favorite(place: Place) {
    const remove = book.saved.some((f) => f.id === place.id);
    await write((b) => ({
      ...b,
      saved: remove
        ? b.saved.filter((f) => f.id !== place.id)
        : [place, ...b.saved],
    }));
    toast.success(remove ? "已取消收藏" : "已加入收藏");
  }
  const previous = useRef<{ raw: Point; converted: Point }>(undefined);
  const fix = async (f: Fix) => {
    try {
      const raw: Point = [f.lng, f.lat];
      const cached = previous.current;
      const point =
        cached && cached.raw[0] === f.lng && cached.raw[1] === f.lat
          ? cached.converted
          : (await project([raw]))[0];
      previous.current = { raw, converted: point };
      move((old) =>
        f.time >= old.time
          ? { point, time: f.time, accuracy: f.accuracy }
          : old,
      );
    } catch {
      toast.error("无法获取高德坐标，请检查配置");
    }
  };
  async function locate() {
    focus((c) => c + 1);
    if (demo) {
      toast.info("演示模式 · 在「我的」中配置高德地图");
      return;
    }
    if (native) await walk.locate().catch(message);
    else
      navigator.geolocation.getCurrentPosition(
        (g) =>
          void fix({
            time: g.timestamp,
            accuracy: g.coords.accuracy,
            lng: g.coords.longitude,
            lat: g.coords.latitude,
          }),
        () => toast.error("请允许浏览器使用定位"),
        { enableHighAccuracy: true },
      );
  }
  useEffect(() => {
    if (!native) return;
    const handles = [
      walk.addListener("shake", () => actions.current.shake()),
      Android.addListener("backButton", () => actions.current.back()),
    ];
    if (!demo) handles.push(walk.addListener("fix", fix));
    if (data.trip && !demo) void locate();
    return () => handles.forEach((h) => void h.then((x) => x.remove()));
  }, []);
  useEffect(() => {
    if (!p) return;
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [p]);
  useEffect(() => {
    if (!p || !ready) {
      draw(undefined);
      return;
    }
    let active = true;
    draw(undefined);
    route(trip?.start ?? position, p, mode)
      .then((r) => {
        if (active) draw(r);
      })
      .catch(() => {
        if (active) draw(null);
      });
    return () => {
      active = false;
    };
  }, [p?.id, mode, ready]);
  useEffect(() => {
    if (arrived && trip) open(true);
  }, [arrived, trip]);
  useEffect(() => {
    if (!trip || demo || !native) return;
    const check = () => void walk.status().then((x) => track(x.active));
    check();
    const timer = setInterval(check, 2500);
    return () => clearInterval(timer);
  }, [trip?.started]);
  async function explore() {
    if (trip || scanning.current || busy) return;
    if (!ready || (!demo && Date.now() - here.time > 60000)) {
      await locate();
      toast.info("等待定位后再摇一摇");
      return;
    }
    scanning.current = true;
    searching(true);
    panel(-1);
    choose(undefined);
    open(false);
    try {
      feedback(s);
      const [pool] = await Promise.all([
        nearby(position, s, !!candidate),
        wait(2050),
      ]);
      const found = pick(
        pool,
        position,
        s,
        book.visits.map((v) => v.place.id),
        last.current,
      );
      if (!found) throw Error("范围内没有合适地点，请扩大半径或调整分类");
      selectPoint(false);
      last.current = found.id;
      choose(found);
      await wait(800);
      feedback(s, true);
    } catch (e) {
      if (!demo) selectPoint(true);
      message(e);
    } finally {
      searching(false);
      scanning.current = false;
    }
  }
  const actions = useRef({ shake: () => {}, back: () => {} });
  actions.current = {
    shake: () => {
      if (tab < 0 && !trip && !p && !document.hidden) void explore();
    },
    back: () => {
      if (tab >= 0) panel(-1);
      else if (confirm) end(false);
      else if (candidate && !scan) choose(undefined);
      else if (!scan) void Android.minimizeApp();
    },
  };
  async function act(fn: () => Promise<void>) {
    if (busy) return;
    working(true);
    try {
      await fn();
    } catch (e) {
      message(e);
    } finally {
      working(false);
    }
  }
  async function start() {
    if (!p || !ready) return;
    const now = Date.now();
    const next: Trip = {
      place: p,
      start: position,
      started: now,
      mode,
      blind: hidden,
      recording: false,
      deadline:
        s.timed && path
          ? now + Math.max(10, Math.ceil(path.minutes * 1.5)) * 60000
          : 0,
      event:
        s.event && (mode === 0 || mode === 3)
          ? events[Math.floor(Math.random() * events.length)]
          : undefined,
    };
    if (native && !demo) await walk.clear();
    await write((b) => ({ ...b, trip: next }));
    choose(undefined);
    tick(now);
    track(false);
    if (s.timed && !next.deadline) toast.info("未获取路线，本次探索不计时");
  }
  async function stop() {
    if (native && !demo) {
      await walk.stop();
      await walk.clear();
    }
    await write((b) => ({ ...b, trip: undefined }));
    end(false);
    track(false);
    open(false);
    if (demo) move({ ...here, point: origin });
  }
  async function checkIn() {
    if (
      !trip ||
      !canCheck(
        position,
        trip.place.point,
        here.accuracy,
        demo ? 0 : Date.now() - here.time,
      )
    )
      throw Error("需要在 100 米内重新定位");
    const time = Date.now(),
      timed = !!trip.deadline && time <= trip.deadline;
    working(true);
    try {
      let points: Point[] = [];
      if (trip.recording) {
        if (demo) points = path?.path ?? [trip.start, trip.place.point];
        else points = await project((await walk.stop()).points);
      }
      const v: Visit = {
        time,
        place: trip.place,
        timed,
        event: trip.done ? trip.event : undefined,
        xp: 50 + (timed ? 30 : 0) + (trip.done ? 15 : 0),
        path: points,
        metres: lengthOf(points),
      };
      await write((b) => ({ ...b, trip: undefined, visits: [v, ...b.visits] }));
      if (native && !demo) void walk.clear();
      track(false);
      open(false);
      feedback(s, true);
      toast.success("打卡成功 · +" + v.xp + " XP");
      if (demo) move({ ...here, point: origin });
    } finally {
      working(false);
    }
  }
  async function recordingChange(on: boolean) {
    if (!trip) return;
    if (on) {
      if (!demo) await walk.start();
      try {
        await write((b) => ({ ...b, trip: { ...trip, recording: true } }));
      } catch (e) {
        if (!demo) await walk.stop();
        throw e;
      }
    } else if (!demo) await walk.stop();
    track(on);
  }
  return (
    <main
      onTouchStart={(e) => (touch.current = e.touches[0].clientY)}
      onTouchEnd={(e) => {
        if (
          tab < 0 &&
          !p &&
          !scan &&
          touch.current > innerHeight - 110 &&
          touch.current - e.changedTouches[0].clientY > 70
        )
          panel(0);
      }}
    >
      <MapView
        onChoose={
          manual && !p && !scan && ready && tab < 0
            ? (point) => {
                const coords = point.map((n) => n.toFixed(5)).join(", ");
                choose({
                  point,
                  id: "pin-" + coords,
                  name: "地图选点",
                  category: -1,
                  city: "自选地点",
                  address: coords,
                });
                open(true);
              }
            : undefined
        }
        position={position}
        radius={s.radius}
        target={hidden ? undefined : p}
        route={hidden || scan ? undefined : path?.path}
        center={center}
        scan={scan}
        ready={ready}
      />
      {tab < 0 && !scan && (
        <div className="top">
          <B
            size="lg"
            aria-label="CityWalk 探索设置"
            className="!px-3.5"
            tint={0.87}
            onClick={() => panel(0)}
          >
            <span className="brand">
              <i>
                <MapPin fill="currentColor" stroke="white" />
              </i>
              CityWalk
              <ChevronDown />
            </span>
          </B>
          {demo && <span className="demo">演示地图</span>}
        </div>
      )}
      {tab >= 0 ? null : scan ? (
        <div className="scan" role="status">
          <div className={p ? "pulse locking" : "pulse"}>
            <i />
            <i />
            <i />
          </div>
          <GlassCard className="px-6 py-3 font-bold" live>
            <span className="slot">
              {p
                ? hidden
                  ? "神秘地点"
                  : p.name
                : categories.map((c) => <span key={c}>{c}</span>)}
            </span>{" "}
            {p ? "已锁定目的地" : "正在寻找目的地…"}
          </GlassCard>
        </div>
      ) : (
        <>
          {!p ? (
            <div className="dock">
              <B
                size="xl"
                material="tinted"
                className={"!px-9 " + primary}
                icon={<Smartphone />}
                iconPosition="start"
                onClick={() => (ready ? explore() : locate())}
              >
                {ready ? "摇一摇探索" : "获取当前位置"}
              </B>
              <B
                aria-label="定位"
                size="lg"
                tint={0.93}
                className="locate w-12 !px-0"
                icon={<LocateFixed color="#007aff" />}
                onClick={locate}
              />
              <div className="hint">
                <ChevronsUp size={15} />
                {manual ? (
                  "轻点地图选址 · 上滑设置"
                ) : (
                  <>
                    上滑设置 · {modes[s.mode]} {s.radius} km
                    {blind ? " · 盲盒" : ""}
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="result">
              <GlassCard live className="p-5" tint={0.94}>
                <div className="stack">
                  <div className="flex gap-2 items-center">
                    {!hidden && p.photo && (
                      <img
                        src={p.photo}
                        alt=""
                        className="size-14 rounded-xl object-cover"
                        onError={(e) => (e.currentTarget.hidden = true)}
                      />
                    )}
                    <div className="grow min-w-0">
                      <small className="text-blue-500">
                        {demo ? "演示 · " : ""}
                        {hidden
                          ? "盲盒探索"
                          : (categories[p.category] ?? "自选地点")}
                      </small>
                      <h2>{hidden ? "一个神秘的地方" : p.name}</h2>
                    </div>
                    {!hidden && (
                      <B
                        className="w-10 !px-0"
                        aria-label={saved ? "取消收藏" : "收藏"}
                        icon={
                          <Heart
                            fill={saved ? "#ff375f" : "none"}
                            color={saved ? "#ff375f" : undefined}
                          />
                        }
                        onClick={() => act(() => favorite(p))}
                      />
                    )}
                    <B
                      className="w-10 !px-0"
                      aria-label={trip ? "结束探索" : "关闭地点"}
                      icon={<X />}
                      onClick={() => (trip ? end(!confirm) : choose(undefined))}
                      disabled={busy}
                    />
                  </div>
                  {confirm ? (
                    <>
                      <p>结束后会丢弃本次未打卡的轨迹。</p>
                      <div className="actions">
                        <B onClick={() => end(false)}>继续探索</B>
                        <B
                          disabled={busy}
                          material="tinted"
                          className="bg-red-500 text-white"
                          onClick={() => act(stop)}
                        >
                          结束探索
                        </B>
                      </div>
                    </>
                  ) : (
                    <>
                      <p>
                        {hidden
                          ? "线索 · " + categories[p.category]
                          : p.address}
                        {!hidden && p.hours ? " · " + p.hours : ""}
                      </p>
                      <div className="metrics">
                        {hidden && trip ? (
                          <ArrowUp
                            style={{
                              transform:
                                "rotate(" +
                                direction(position, p.point) +
                                "deg)",
                            }}
                          />
                        ) : (
                          <Footprints />
                        )}
                        <b>{format(metres)}</b>
                        {hidden && trip ? "正北朝上" : "直线"} · {modes[mode]}{" "}
                        {arrived && trip
                          ? "已抵达"
                          : path
                            ? "约 " +
                              path.minutes +
                              " 分钟 · " +
                              format(path.metres)
                            : path === null
                              ? "路线不可用"
                              : "规划中…"}
                      </div>
                      {!trip ? (
                        <div className="actions">
                          <B
                            size="lg"
                            aria-label="换一个"
                            icon={<RotateCw />}
                            onClick={
                              p.category < 0
                                ? () => {
                                    choose(undefined);
                                    selectPoint(true);
                                  }
                                : explore
                            }
                          >
                            换一个
                          </B>
                          <B
                            disabled={busy || !ready || path === undefined}
                            size="lg"
                            material="tinted"
                            className={primary}
                            icon={<Navigation />}
                            onClick={() => act(start)}
                          >
                            {hidden ? "接受盲盒" : "出发"}
                          </B>
                        </div>
                      ) : (
                        <>
                          {!!trip.deadline && (
                            <strong className="text-blue-500">
                              {remaining
                                ? "限时挑战 · " +
                                  Math.floor(remaining / 60) +
                                  " 分 " +
                                  (remaining % 60) +
                                  " 秒"
                                : "挑战已超时，仍可打卡"}
                            </strong>
                          )}
                          {trip.event && (
                            <div className="event">
                              <Dices size={20} />
                              <p>{trip.event}</p>
                              <B
                                size="sm"
                                aria-label="完成事件"
                                material="tinted"
                                icon={<Check />}
                                disabled={trip.done || busy}
                                className={trip.done ? primary : subtle}
                                onClick={() =>
                                  act(() =>
                                    write((b) => ({
                                      ...b,
                                      trip: { ...trip, done: true },
                                    })),
                                  )
                                }
                              >
                                {trip.done ? "已完成" : "完成"}
                              </B>
                            </div>
                          )}
                          {(demo || native) && (
                            <Switch
                              checked={recording}
                              disabled={busy}
                              label={
                                demo
                                  ? "模拟轨迹记录"
                                  : "记录 GPS 轨迹（含后台）"
                              }
                              onChange={(n) =>
                                void act(() => recordingChange(n))
                              }
                            />
                          )}
                          {(!arrived || !demo) && (
                            <div className="actions">
                              {hidden ? (
                                <B onClick={() => open(true)}>揭晓地点</B>
                              ) : (
                                !demo && (
                                  <B
                                    onClick={() =>
                                      navigate(p, mode).catch(message)
                                    }
                                    icon={<Navigation />}
                                  >
                                    高德导航
                                  </B>
                                )
                              )}
                              {demo ? (
                                !arrived && (
                                  <B
                                    material="tinted"
                                    className={primary}
                                    onClick={() =>
                                      move({ ...here, point: p.point })
                                    }
                                  >
                                    模拟抵达
                                  </B>
                                )
                              ) : (
                                <B onClick={locate} icon={<LocateFixed />}>
                                  重新定位
                                </B>
                              )}
                            </div>
                          )}
                          {arrived ? (
                            <GlassSlideToConfirm
                              pendingLabel="验证位置"
                              successLabel="已打卡"
                              errorLabel="重试打卡"
                              onConfirmError={message}
                              onConfirm={checkIn}
                            >
                              滑动打卡
                            </GlassSlideToConfirm>
                          ) : (
                            <p>
                              {!demo &&
                              (!ready ||
                                clock - here.time > 30000 ||
                                here.accuracy > 60)
                                ? "等待精确定位，请检查 GPS 信号"
                                : "抵达目的地 100 米内即可滑动打卡"}
                            </p>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </GlassCard>
            </div>
          )}
        </>
      )}
      {tab >= 0 && (
        <Panel
          tab={tab}
          setTab={panel}
          manual={() => {
            panel(-1);
            choose(undefined);
            selectPoint(true);
            if (!ready) void locate();
            toast.info("定位后轻点地图选择目的地");
          }}
          s={s}
          patch={patch}
          close={() => panel(-1)}
          diary={book}
          locked={!!trip}
          favorite={(place) => void act(() => favorite(place))}
          save={async (v) => {
            await write((b) => ({
              ...b,
              visits: b.visits.map((old) => (old.time === v.time ? v : old)),
            })).catch(message);
          }}
          go={(place) => {
            if (!ready) {
              panel(-1);
              void locate();
              return;
            }
            choose(place);
            open(true);
            panel(-1);
          }}
        />
      )}
      <GlassToaster side="top" maxVisible={2} />
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
get<Diary>(store)
  .then(async (data) => {
    if (!data) {
      data = { visits: [], saved: [] };
      await set(store, data);
    }
    root.render(<CityWalk data={data} />);
  })
  .catch(() =>
    root.render(<p>无法打开本机存储，请检查设备剩余空间后重试。</p>),
  );

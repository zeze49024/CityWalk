import { useState, useEffect, type ReactNode } from "react";
import { GlassButton as B, GlassTabs } from "@/components/liquid-glass";
import { RangeSlider } from "@/components/liquid-glass/controls/RangeSlider";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { toast } from "@/components/liquid-glass/glass-toast";
import {
  ChevronLeft,
  X,
  Medal,
  MapPinned,
  Trash2,
  Heart,
  Settings2,
  CalendarDays,
  ImagePlus,
  Trophy,
  Footprints,
  Globe,
  Timer,
  ArrowRight,
} from "lucide-react";
import {
  limits,
  modes,
  categories,
  stats,
  format,
  origin,
  type Settings,
  type Visit,
  type Diary,
  type Place,
} from "./domain";
import { demo, direct, hasDefault, restoreMap, setMap } from "./services";
import { MapView, icons } from "./MapView";
export const primary = "bg-[#007aff] text-white shadow-lg shadow-blue-600/20";
export const subtle =
  "bg-white text-slate-800 dark:bg-neutral-800 dark:text-white";
export const panels = ["探索设置", "挑战", "足迹", "我的"];
export function Tabs({
  options,
  value,
  change,
  label,
}: {
  options: string[];
  value: number;
  change: (n: number) => void;
  label: string;
}) {
  return (
    <GlassTabs
      aria-label={label}
      className="w-full [&_[role=radio]]:flex-1"
      options={options.map((label, i) => ({ label, value: String(i) }))}
      value={String(value)}
      onValueChange={(v) => change(+v)}
    />
  );
}
function Row({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="row">
      <div>{children}</div>
      {action}
    </div>
  );
}
function Config({ locked }: { locked: boolean }) {
  const [k, K] = useState(""),
    [h, H] = useState(""),
    [device, select] = useState(direct || demo ? 0 : 1);
  return (
    <>
      <h3>高德地图</h3>
      <p>
        当前使用
        {demo
          ? "虚构城市演示，打卡与真实足迹分开保存。"
          : "高德地图。定位坐标将用于高德地图、地点搜索和路线规划。"}
        {!demo && (direct ? "当前为个人直连。" : "当前使用安全代理。")}
      </p>
      <Tabs
        options={["个人直连", "安全代理"]}
        value={device}
        change={(n) => {
          select(n);
          H("");
        }}
        label="地图接入方式"
      />
      {!device && (
        <p>
          直连凭据会保存在本机，可被提取。只在可信设备上使用，公开分发请使用代理。
        </p>
      )}
      <Field>
        <FieldLabel>更换 Web 端 JS API Key</FieldLabel>
        <GlassInput
          type="password"
          autoComplete="off"
          value={k}
          onValueChange={K}
          clearLabel="清空"
          placeholder="CityWalk 专用 Key"
        />
      </Field>
      <Field>
        <FieldLabel>{device ? "安全代理地址" : "JS API 安全密钥"}</FieldLabel>
        <GlassInput
          type={device ? "url" : "password"}
          autoComplete="off"
          value={h}
          onValueChange={H}
          clearLabel="清空"
          placeholder={device ? "https://域名/_AMapService" : "仅用于个人调试"}
        />
      </Field>
      <B
        disabled={locked || !k || !h}
        material="tinted"
        className={primary}
        onClick={() => {
          try {
            if (device) setMap(k.trim(), h.trim());
            else setMap(k.trim(), "", h.trim());
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      >
        保存并重新载入
      </B>
      {!demo && (
        <B
          disabled={locked}
          material="tinted"
          className={subtle}
          onClick={() => setMap("", "")}
        >
          切换至演示地图
        </B>
      )}
      {hasDefault && localStorage.getItem("mapKey") !== null && (
        <B
          disabled={locked}
          material="tinted"
          className={subtle}
          onClick={restoreMap}
        >
          恢复内置地图配置
        </B>
      )}
      {locked && <p>请先结束当前探索再切换地图。</p>}
    </>
  );
}
function Photo({ photo }: { photo: Blob }) {
  const [url, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(photo);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  return url ? <img className="photo" src={url} alt="足迹照片" /> : null;
}
const dateKey = (time: number) => new Date(time).toLocaleDateString("sv-SE");
function History({
  visits,
  save,
}: {
  visits: Visit[];
  save: (v: Visit) => Promise<void>;
}) {
  const [heat, setHeat] = useState(false),
    [selected, choose] = useState<number>(),
    [period, select] = useState(0);
  const [month, setMonth] = useState(dateKey(Date.now()).slice(0, 7)),
    [day, setDay] = useState("");
  const [year, m] = month.split("-").map(Number);
  const focus = visits.find((v) => v.time === selected);
  const report = visits.filter((v) =>
    dateKey(v.time).startsWith(period === 0 ? month : String(year)),
  );
  function shift(step: number) {
    setMonth(dateKey(+new Date(year, m - 1 + step, 1)).slice(0, 7));
    setDay("");
    choose(undefined);
  }
  return (
    <>
      <div className="mini">
        <MapView
          history={focus ? [focus] : visits}
          position={origin}
          center={0}
          radius={2}
          scan={false}
          heat={heat}
          route={focus?.path}
          ready
        />
      </div>
      <Row action={<Switch label="热力图" checked={heat} onChange={setHeat} />}>
        {focus ? focus.place.name : visits.length + " 次打卡"}
      </Row>
      {focus && (
        <>
          <p>
            {new Date(focus.time).toLocaleString()} · +{focus.xp} XP ·{" "}
            {focus.path.length > 1
              ? (demo ? "模拟 " : "实录 ") + format(focus.metres)
              : "未记录轨迹"}
          </p>
          {focus.photo && <Photo photo={focus.photo} />}
          <Field>
            <FieldLabel>旅行日记</FieldLabel>
            <GlassInput
              key={focus.time}
              placeholder="写下今天的发现"
              defaultValue={focus.note || ""}
              maxLength={240}
              clearLabel="清空"
              onBlur={(e) =>
                void save({ ...focus, note: e.currentTarget.value })
              }
            />
          </Field>
          <div className="flex gap-2">
            <B
              asChild
              material="tinted"
              className={subtle}
              icon={<ImagePlus />}
            >
              <label>
                选择照片
                <input
                  type="file"
                  hidden
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && f.type.startsWith("image/"))
                      void save({ ...focus, photo: f });
                  }}
                />
              </label>
            </B>
            <B
              material="tinted"
              className={primary}
              onClick={() => choose(undefined)}
            >
              收起记录
            </B>
          </div>
        </>
      )}
      <Tabs
        options={["月度报告", "年度报告"]}
        value={period}
        change={(n) => {
          select(n);
          setDay("");
        }}
        label="统计范围"
      />
      <div className="flex items-center justify-between">
        <B
          aria-label="上期"
          onClick={() => shift(period ? -12 : -1)}
          icon={<ChevronLeft />}
        />
        <strong>{period ? year + " 年" : month}</strong>
        <B
          disabled={
            month >= dateKey(Date.now()).slice(0, 7) ||
            (!!period && year === new Date().getFullYear())
          }
          aria-label="下期"
          onClick={() => shift(period ? 12 : 1)}
          icon={<ArrowRight />}
        />
      </div>
      <div className="numbers">
        <b>
          {report.length}
          <small>次探索</small>
        </b>
        <b>
          {stats(report).cities.length}
          <small>座城市</small>
        </b>
        <b>
          {(report.reduce((a, b) => a + b.metres, 0) / 1000).toFixed(1)}
          <small>记录公里</small>
        </b>
      </div>
      {!period && (
        <div className="calendar">
          {Array.from("一二三四五六日").map((n) => (
            <strong key={n}>{n}</strong>
          ))}
          {Array.from(
            { length: (new Date(year, m - 1, 1).getDay() + 6) % 7 },
            (_, i) => (
              <span key={-i} />
            ),
          )}
          {Array.from({ length: new Date(year, m, 0).getDate() }, (_, i) => {
            const d = month + "-" + String(i + 1).padStart(2, "0");
            return report.some((v) => dateKey(v.time) === d) ? (
              <B
                key={d}
                size="sm"
                material="tinted"
                className={
                  "w-8 !px-0 " +
                  (d === day ? primary : "bg-blue-100 text-blue-700")
                }
                onClick={() => setDay(day === d ? "" : d)}
              >
                {i + 1}
              </B>
            ) : (
              <span key={d}>{i + 1}</span>
            );
          })}
        </div>
      )}
      {!report.length && (
        <p>这段时间还没有足迹。到达目的地后滑动打卡，就能在这里回看行程。</p>
      )}
      {report
        .filter((v) => !day || dateKey(v.time) === day)
        .map((v) => (
          <Row
            key={v.time}
            action={
              <B
                aria-label="查看记录"
                icon={<MapPinned />}
                onClick={() => {
                  choose(v.time);
                  document
                    .querySelector(".sheet")
                    ?.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            }
          >
            <b>{v.place.name}</b>
            <p>
              {dateKey(v.time)} · +{v.xp} XP
            </p>
          </Row>
        ))}
    </>
  );
}
export function Panel({
  tab,
  setTab,
  manual,
  s,
  patch,
  close,
  diary,
  save,
  go,
  favorite,
  locked,
}: {
  tab: number;
  setTab: (n: number) => void;
  manual: () => void;
  s: Settings;
  patch: (p: Partial<Settings>) => void;
  close: () => void;
  diary: Diary;
  save: (v: Visit) => Promise<void>;
  go: (p: Place) => void;
  favorite: (p: Place) => void;
  locked: boolean;
}) {
  const [min, , max] = limits[s.mode];
  const { xp, level, title, cities, badges } = stats(diary.visits);
  const flip = (
    name: "timed" | "event" | "sound" | "vibrate",
    label: string,
  ) => (
    <Switch
      label={label}
      checked={s[name]}
      onChange={(v) => patch({ [name]: v })}
    />
  );
  const Header = [Settings2, Timer, Footprints, Trophy][tab];
  return (
    <div className="veil" onClick={close}>
      <section
        className="sheet"
        role="dialog"
        aria-label={panels[tab]}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>
            <Header />
            {panels[tab]}
          </h2>
          <B
            aria-label="关闭"
            className="w-10 !px-0"
            material="tinted"
            onClick={close}
            icon={<X />}
          />
        </header>
        <Tabs options={panels} value={tab} change={setTab} label="CityWalk" />
        {tab === 0 && (
          <>
            <h3>出行方式</h3>
            <Tabs
              options={modes}
              value={s.mode}
              change={(mode) => patch({ mode, radius: limits[mode][1] })}
              label="出行方式"
            />
            <RangeSlider
              label={`探索半径　${s.radius} km`}
              startIcon="none"
              endIcon="none"
              min={min}
              max={max}
              value={s.radius}
              step={0.5}
              showValue={false}
              onChange={(radius) => patch({ radius })}
            />
            <Tabs
              options={["普通探索", "盲盒探索"]}
              label="探索方式"
              value={+s.blind}
              change={(n) => patch({ blind: !!n })}
            />
            <h3>
              想去哪里 <small>可多选</small>
            </h3>
            <div className="choices">
              {["不限分类", ...categories].map((label, i) => {
                const idx = i - 1,
                  selected = i ? s.filters.includes(idx) : !s.filters.length,
                  Icon = i ? icons[idx] : Globe;
                return (
                  <B
                    key={label}
                    size="sm"
                    aria-pressed={selected}
                    material="tinted"
                    className={"!px-3 " + (selected ? primary : subtle)}
                    icon={<Icon />}
                    iconPosition="start"
                    onClick={() =>
                      patch({
                        filters: !i
                          ? []
                          : selected
                            ? s.filters.filter((f) => f !== idx)
                            : [...s.filters, idx],
                      })
                    }
                  >
                    {label}
                  </B>
                );
              })}
            </div>
            <B size="lg" material="tinted" className={primary} onClick={close}>
              完成设置
            </B>
            {!demo && !locked && (
              <B
                material="tinted"
                className={subtle}
                icon={<MapPinned />}
                onClick={manual}
              >
                在地图上选点
              </B>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            <h3>下一次出发</h3>
            {flip("timed", "限时挑战")}
            <p>
              从接受目的地开始计时，限时为路线预计用时的 1.5 倍，至少 10
              分钟。按时打卡额外获得 30 XP。超时仍可打卡。
            </p>
            {flip("event", "随机事件")}
            <p>
              步行或乘公交时会遇到一项随机小任务。完成后自己确认，打卡时额外获得
              15 XP。
            </p>
            <h3>挑战记录</h3>
            <Row action={<Timer />}>
              按时到达 · {diary.visits.filter((v) => v.timed).length} 次
            </Row>
            <Row action={<CalendarDays />}>
              完成事件 · {diary.visits.filter((v) => v.event).length} 次
            </Row>
          </>
        )}
        {tab === 2 && <History visits={diary.visits} save={save} />}
        {tab === 3 && (
          <>
            <section className="profile">
              <h2>
                Lv.{level}　{title}
              </h2>
              <p>
                {xp} XP · 距离下一级还差 {100 - (xp % 100)} XP
              </p>
              <progress value={xp % 100} max={100} />
            </section>
            <h3>探索成就</h3>
            <div className="badges">
              {badges.map(([label, unlocked, description]) => (
                <div className={unlocked ? "earned" : ""} key={label}>
                  <Medal />
                  <b>{label}</b>
                  <small>{description}</small>
                </div>
              ))}
            </div>
            <h3>城市图鉴</h3>
            {!cities.length && <p>首次打卡后解锁城市。</p>}
            {cities.map((city) => (
              <Row key={city} action={<MapPinned />}>
                {city} ·{" "}
                {
                  new Set(
                    diary.visits
                      .filter((v) => v.place.city === city)
                      .map((v) => v.place.id),
                  ).size
                }{" "}
                个地点
              </Row>
            ))}
            <h3>
              <Heart /> 我的收藏
            </h3>
            {!diary.saved.length && (
              <p>在地点卡片上轻点爱心，收藏下一次出发的灵感。</p>
            )}
            {diary.saved.map((p) => (
              <Row
                key={p.id}
                action={
                  <div className="flex gap-2">
                    <B
                      className="w-10 !px-0"
                      icon={<Trash2 />}
                      aria-label="取消收藏"
                      onClick={() => favorite(p)}
                    />
                    <B
                      disabled={locked}
                      className="w-10 !px-0"
                      icon={<ArrowRight />}
                      aria-label="前往"
                      onClick={() => go(p)}
                    />
                  </div>
                }
              >
                <b>{p.name}</b>
                <p>{p.city}</p>
              </Row>
            ))}
            <h3>探索反馈</h3>
            {flip("vibrate", "触感反馈")}
            {flip("sound", "搜索和锁定音效")}
            <Config locked={locked} />
            <p>CityWalk · 0.1.0-beta1 · 记录保存在本机</p>
          </>
        )}
      </section>
    </div>
  );
}

import { memo, useEffect, useRef, useState } from "react";
import {
  Trees,
  Coffee,
  Landmark,
  Utensils,
  BookOpen,
  Palette,
  ShoppingBag,
  Mountain,
  Camera,
  House,
  Clapperboard,
  MapPin,
} from "lucide-react";
import {
  demoPlaces,
  delta,
  offset,
  origin,
  type Point,
  type Place,
  type Visit,
} from "./domain";
import { demo, sdk } from "./services";
import { toast } from "@/components/liquid-glass/glass-toast";

export const icons = [
  Trees,
  Coffee,
  Landmark,
  Utensils,
  BookOpen,
  Palette,
  ShoppingBag,
  Mountain,
  Camera,
  House,
  Clapperboard,
];
export const colors = [
  "#2bb26c",
  "#a87045",
  "#9170e2",
  "#ff8833",
  "#5676da",
  "#e25299",
  "#fa7845",
  "#26aeae",
  "#497dda",
  "#b17c4d",
  "#ab63dc",
];
type Props = {
  onChoose?: (point: Point) => void;
  position: Point;
  center: number;
  radius: number;
  target?: Place;
  route?: Point[];
  scan: boolean;
  history?: Visit[];
  heat?: boolean;
  ready: boolean;
};
const river =
  "M 430,-700 C 360,-350 65,-420 133,-227 C 168,-134 279,-130 216,-26 C 173,48 88,27 73,152 S -47,272 -117,329 S -245,538 -456,500";
const roads = [
  "M -560,-3 Q -140,-74 75,-36 L490,-62",
  "M -140,-540 L -121,-121 Q -97,63 -174,540",
  "M -620,207 L-50,156 Q70,138 520,215",
  "M -511,-228 L -74,-185 L 516,-262",
  "M -65,-500 L-4,-222 L 28,-92 L-4,159 L-104,540",
  "M -412,288 L -161,72 L 87,-55 L 311,-390",
  "M -400,-341 L-213,-305 Q0,-295 441,-409",
  "M -420,373 L-50,284 L411,340",
  "M -336,-470 L-234,-64 L-288,480",
  "M 343,-538 L 278,-124 L 302,442",
  "M -330,-452 L-210,-189 L-175,-58 L -54,220 L200,457",
];
const labels: [string, number, number, number][] = [
  ["西 林 路", -53, -43, 3],
  ["迎 春 路", -74, 161, -6],
  ["文 昌 街", 13, -125, 77],
  ["城 西 大 道", -119, -162, 86],
  ["长 乐 路", -55, -188, 5],
  ["榆 树 街", 70, -51, -56],
  ["花 市 街", -75, 76, -28],
  ["江 北 路", -64, -304, -3],
  ["滨 江 大 道", 143, 164, 9],
  ["云 杉 街", -133, 114, -81],
  ["南 安 路", -35, 282, -10],
];
const Drawing = memo(function Drawing() {
  return (
    <svg className="drawing" viewBox="-600 -600 1200 1200" aria-hidden>
      <defs>
        <pattern
          id="blocks"
          width="115"
          height="94"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-9)"
        >
          <rect width="115" height="94" fill="var(--land)" />
          <path
            fill="var(--block)"
            d="M3 3h22v16H3z M6 23h16v15H6z M31 4h36v15H31z M31 24h9v12h-9z M45 24h21v12H45z M75 4h15v25H75z M94 4h16v33H94z M4 45h20v44H4z M31 43h34v18H31z M32 70h10v18H32z M47 70h21v18H47z M75 44h34v12H75z M76 62h12v25H76z M95 62h14v24H95z"
          />
          <path
            d="M0 0H115V94H0ZM27 0V94 M71 0V94 M0 40H115 M27 65H71"
            stroke="var(--road)"
            fill="none"
            strokeWidth="2.6"
          />
        </pattern>
      </defs>
      <rect x="-600" y="-600" width="1200" height="1200" fill="url(#blocks)" />
      <g fill="var(--park)">
        <path d="M-158 -128L-87 -151 Q-49 -95 -54 -66 L-145 -48Z M-92 26L-39 4L-20 51L-73 77Z M65 -245L126 -278L178 -148L108 -137Z M110 47L188 12L231 54L204 135L134 114Z M-222 148L-163 171L-195 231L-280 210Z M-54 217L4 179L65 239L13 282Z M-320 -325L-121 -372L-134 -298L-276 -247Z M28 -30L75 -28L63 0L33 7Z M-73 -260L-23 -275L-32 -222L-63 -229Z" />
        <path d={river} stroke="var(--park)" strokeWidth="54" fill="none" />
      </g>
      <path
        d="M-120 -97q20 -37 39 -18t-9 24q-26 36 -30 -6 M-190 194q-21 -10 -40 4t36 4Z"
        fill="var(--water)"
      />
      <path d={river} fill="none" stroke="var(--water)" strokeWidth="39" />
      <g fill="none" strokeLinejoin="round">
        {roads.map((d, i) => (
          <g key={d}>
            <path d={d} stroke="var(--edge)" strokeWidth={i < 4 ? 8 : 6} />
            <path d={d} stroke="var(--road)" strokeWidth={i < 4 ? 6.5 : 5} />
          </g>
        ))}
      </g>
      <g fill="var(--street)" fontSize="8" textAnchor="middle">
        {labels.map(([n, x, y, r]) => (
          <text
            key={n}
            transform={"translate(" + x + " " + y + ") rotate(" + r + ")"}
          >
            {n}
          </text>
        ))}
      </g>
      <g
        fill="var(--district)"
        textAnchor="middle"
        fontSize="15"
        fontWeight="600"
      >
        <text x="-30" y="-235">
          长 乐 区
        </text>
        <text x="-92" y="227">
          南 城 区
        </text>
        <text x="163" y="249">
          东 岸 区
        </text>
      </g>
      <text
        x="123"
        y="35"
        fill="#328fc0"
        fontSize="10"
        transform="rotate(-38 123 35)"
      >
        云 川 江
      </text>
    </svg>
  );
});
const toXY = (p: Point) => delta(origin, p).map((x) => x * 0.1) as Point;
const style = (p: Point) => {
  const [left, top] = toXY(p);
  return { left, top };
};
function Atlas({
  position,
  radius,
  target,
  route,
  scan,
  center,
  history,
  heat,
}: Props) {
  const [[dx, dy, z], set] = useState([0, 0, 1]);
  const pointers = useRef(new Map<number, Point>());
  const [x, y] = toXY(target?.point ?? position);
  const zoom = history?.length
    ? 0.53 * z
    : Math.min(2.1, Math.max(0.7, (innerWidth * 0.435) / (100 * radius))) *
      z *
      (target ? 1.14 : scan ? 0.9 : 1);
  const pan = (a: number, b: number, k: number) =>
    set([
      Math.max(-135, Math.min(135, a)),
      Math.max(-170, Math.min(170, b)),
      Math.max(0.92, Math.min(2.5, k)),
    ]);
  useEffect(() => {
    set([0, 0, 1]);
  }, [center, target?.id, scan]);
  return (
    <div
      className="atlas"
      onWheel={(e) => pan(dx, dy, z - e.deltaY * 0.002)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
      }}
      onPointerMove={(e) => {
        const pts = pointers.current,
          old = pts.get(e.pointerId);
        if (!old) return;
        const other = [...pts.entries()].find(
          ([id]) => id !== e.pointerId,
        )?.[1];
        if (other) {
          const dist = (a: number, b: number) =>
            Math.hypot(other[0] - a, other[1] - b);
          pan(
            dx,
            dy,
            (z * dist(e.clientX, e.clientY)) / Math.max(1, dist(...old)),
          );
        } else pan(dx + e.clientX - old[0], dy + e.clientY - old[1], z);
        pts.set(e.pointerId, [e.clientX, e.clientY]);
      }}
      onPointerUp={(e) => pointers.current.delete(e.pointerId)}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
    >
      <div
        className="world"
        style={{
          transform:
            "translate(" +
            dx +
            "px," +
            (dy - (target ? 88 : 0)) +
            "px) scale(" +
            zoom +
            ") translate(" +
            -x +
            "px," +
            -y +
            "px)",
          transition: pointers.current.size ? "none" : undefined,
        }}
      >
        <Drawing />
        {!target && !history && (
          <div
            className="radius"
            style={{ ...style(position), width: radius * 200 }}
          />
        )}
        {route && (
          <svg className="drawing" viewBox="-600 -600 1200 1200">
            <polyline
              points={route.map((p) => toXY(p).join(",")).join(" ")}
              fill="none"
              stroke="#007aff"
              strokeWidth="5"
              strokeDasharray="9 5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        {demoPlaces
          .slice(0, 11)
          .filter(
            (p, i) =>
              !history && i !== 6 && i !== 7 && i !== 9 && p.id !== target?.id,
          )
          .map((p) => {
            const Icon = icons[p.category];
            return (
              <div
                key={p.id}
                className="poi"
                style={{
                  ...style(p.point),
                  transform: "translate(-50%,-50%) scale(" + 1 / zoom + ")",
                  color: colors[p.category],
                }}
              >
                <i style={{ background: colors[p.category] }}>
                  <Icon />
                </i>
                <span>{p.name}</span>
              </div>
            );
          })}
        {history?.map((v) => (
          <div
            className={heat ? "heat" : "visited"}
            key={v.time}
            style={style(v.place.point)}
          />
        ))}
        {!history && <div className="me" style={style(position)} />}
        {target && (
          <div className="target" style={style(target.point)}>
            <MapPin fill="#007aff" color="white" size={44} />
          </div>
        )}
      </div>
    </div>
  );
}
function LiveMap(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [map, set] = useState<any>();
  const picking = !!props.onChoose;
  const {
    position,
    ready,
    target,
    route,
    radius,
    history,
    heat,
    center,
    scan,
  } = props;
  useEffect(() => {
    let active = true,
      instance: any;
    sdk()
      .then((A) => {
        if (active) {
          instance = new A.Map(root.current, {
            center: position,
            zoom: 14,
            mapStyle: matchMedia("(prefers-color-scheme: dark)").matches
              ? "amap://styles/dark"
              : "amap://styles/normal",
            viewMode: "2D",
          });
          set(instance);
        }
      })
      .catch(() => toast.error("高德地图加载失败，请检查配置"));
    return () => {
      active = false;
      instance?.destroy();
    };
  }, []);
  useEffect(() => {
    if (!map || !props.onChoose) return;
    const pick = (event: any) =>
      props.onChoose?.([event.lnglat.lng, event.lnglat.lat]);
    map.on("click", pick);
    return () => {
      map.off("click", pick);
    };
  }, [map, props.onChoose]);
  useEffect(() => {
    if (!map || (!ready && !history)) return;
    const A = (window as any).AMap;
    const items: any[] = [];
    let layer: any;
    if (history) {
      if (heat && history.length) {
        layer = new A.HeatMap(map, { radius: 40 });
        layer.setDataSet({
          data: history.map((v) => ({
            lng: v.place.point[0],
            lat: v.place.point[1],
            count: 1,
          })),
          max: 2,
        });
      }
      for (const v of history)
        items.push(new A.Marker({ position: v.place.point, visible: !heat }));
    } else {
      items.push(
        new A.Marker({
          position,
          content: '<div class="me"></div>',
          anchor: "center",
        }),
      );
      if (target) items.push(new A.Marker({ position: target.point }));
      else if (!picking)
        items.push(
          new A.Circle({
            bubble: true,
            center: position,
            radius: radius * 1000,
            strokeColor: "#007aff",
            strokeWeight: 1,
            strokeStyle: "dashed",
            fillColor: "#007aff",
            fillOpacity: 0.06,
          }),
        );
    }
    if (route?.length)
      items.push(
        new A.Polyline({
          path: route,
          strokeColor: "#007aff",
          strokeWeight: 6,
          showDir: true,
        }),
      );
    if (items.length) map.add(items);
    return () => {
      if (items.length) map.remove(items);
      layer?.setMap(null);
    };
  }, [map, position, target, route, radius, history, heat, ready, picking]);
  useEffect(() => {
    if (!map || !(history ? history.length : ready) || !root.current) return;
    if (!target && picking) {
      const metresPerPixel =
        (radius * 2000) / Math.max(160, root.current.clientWidth - 50);
      map.setZoomAndCenter(
        Math.floor(
          Math.log2(
            (156543.033928 * Math.cos((position[1] * Math.PI) / 180)) /
              metresPerPixel,
          ),
        ),
        position,
      );
      return;
    }
    if (!target || history) {
      map.setFitView(
        undefined,
        false,
        history ? [18, 18, 18, 18] : [24, 24, 24, 24],
        17,
      );
      return;
    }
    // Keep the entire route above the destination sheet on narrow phones.
    const { clientWidth: w, clientHeight: h } = root.current;
    const points = [position, target.point, ...(route ?? [])].map((p) =>
      delta(position, p),
    );
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const west = Math.min(...xs),
      east = Math.max(...xs),
      north = Math.min(...ys),
      south = Math.max(...ys);
    const top = 108,
      bottom = Math.min(h * 0.53, 360);
    const resolution = Math.max(
      1,
      (east - west) / Math.max(100, w - 90),
      (south - north) / Math.max(100, h - top - bottom),
    );
    const scale = 156543.033928 * Math.cos((position[1] * Math.PI) / 180);
    const zoom = Math.min(17, Math.floor(Math.log2(scale / resolution)));
    const focus = offset(
      position,
      (east + west) / 2,
      (south + north + ((bottom - top) * scale) / 2 ** zoom) / 2,
    );
    map.setZoomAndCenter(zoom, focus, false, 450);
  }, [map, ready, target, center, radius, route, scan, history, picking]);
  return <div className="atlas" ref={root} />;
}
export function MapView(props: Props) {
  return demo ? <Atlas {...props} /> : <LiveMap {...props} />;
}

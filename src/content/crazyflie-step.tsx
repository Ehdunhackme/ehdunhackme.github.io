"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import tape from "./crazyflie-optics.json";
import s from "./crazyflie-trace.module.css";

type Shot = (typeof tape.frames)[number];
type View = "race" | "actor" | "pace";
const names = {
  race: "In flight",
  actor: "Train the actor",
  pace: "Train pace",
};
const stages = {
  race: [
    "camera and vehicle state",
    "gate model",
    "flight physics",
    "residual actor",
    "pace and control limits",
  ],
  actor: [
    "saved state",
    "actor correction",
    "flight gradient",
    "paired gradient estimate",
    "actor update",
  ],
  pace: [
    "starting state",
    "original continuation",
    "changed continuation",
    "return difference",
    "learned correction",
  ],
};
const modes = Object.keys(stages) as View[];
// Match the colors of the neighboring SmollerTTS article.
const ink = "var(--strong)",
  muted = "var(--muted)",
  wire = "var(--flow)",
  rule = "var(--rule)";
const blue = "var(--chart-small)",
  vermilion = "var(--chart-own)",
  violet = "var(--chart-large)",
  gold = "var(--chart-medium)",
  mint = "var(--mint)";
const palette = {
  race: [vermilion, blue, gold, violet, mint],
  actor: [gold, violet, vermilion, blue, mint],
  pace: [gold, blue, vermilion, mint, violet],
};
const digits = (x: number, d = 2) => x.toFixed(d).replace("-", "−");
const num = (x: number) => x.toLocaleString("en-US");
const labels = [
  "#121518",
  "#fa5017",
  "#00a3ae",
  "#f9ae18",
  "#296de0",
  "#e4383a",
  "#1ca666",
  "#8e50dc",
  "#fb6612",
];
const dir = (x: number) => (x > 0 ? "left" : "right");
const stamp = (tick: number) => (tick / 10).toFixed(1) + " s";

// The same run-length encoded labels as the flight recording. A blackout
// replaces every pixel with background, including missed detections.
function Mask({
  r,
  x = 0,
  y = 0,
  width = 112,
}: {
  r: Shot;
  x?: number;
  y?: number;
  width?: number;
}) {
  const paths = labels.map(() => "");
  let pos = 0;
  for (const code of r.camera) {
    const label = code % 10;
    let n = Math.floor(code / 10);
    while (n) {
      const col = pos % 112,
        row = Math.floor(pos / 112),
        size = Math.min(112 - col, n);
      if (label)
        paths[label] +=
          "M" + col + " " + row + "h" + size + "v1h-" + size + "Z";
      pos += size;
      n -= size;
    }
  }
  return (
    <g
      data-mask={r.tick}
      transform={"translate(" + x + " " + y + ") scale(" + width / 112 + ")"}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect width="112" height="84" fill={labels[0]} />
      {paths.map((d, k) => d && <path key={k} d={d} fill={labels[k]} />)}
    </g>
  );
}

function Quad({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g
      transform={"translate(" + x + " " + y + ") scale(" + scale + ")"}
      stroke={ink}
      fill="var(--bg)"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      <path d="M-13-13L13 13M-13 13L13-13" strokeWidth={3.6} />
      <rect x={-7} y={-10} width={14} height={20} fill="#20222b" />
      <path d="M-5-5H5V7H-5Z" fill="#ffc160" />
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => (
          <g
            key={a + "," + b}
            transform={"translate(" + a * 13 + " " + b * 13 + ")"}
          >
            <circle r={10} />
            <path
              d="M-8 0H8"
              transform={"rotate(" + (a * b > 0 ? 30 : 125) + ")"}
              strokeWidth={2.6}
            />
            <circle r="1.8" fill={ink} />
          </g>
        )),
      )}
    </g>
  );
}

type Controls = {
  view: View;
  step: number;
  choose: (k: number) => void;
  shot: Shot;
  id: string;
};
function Arrow({
  d,
  id,
  back = false,
}: {
  d: string;
  id: string;
  back?: boolean;
}) {
  return (
    <path
      d={d}
      stroke={back ? violet : wire}
      strokeWidth={back ? 1.3 : 1}
      fill="none"
      strokeDasharray={back ? "4 3" : undefined}
      markerEnd={"url(#" + id + (back ? "-return" : "-flow") + ")"}
    />
  );
}

function Box({
  w,
  label,
  x = 0,
  y = 0,
  taper = 0,
  tone = "currentColor",
}: {
  w: number;
  label: string;
  x?: number;
  y?: number;
  taper?: number;
  tone?: string;
}) {
  const a = Math.max(-taper, 0),
    b = Math.max(taper, 0);
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <path
        className={s.area}
        stroke={tone}
        fill={tone}
        d={"M" + a + " 0H" + (w - a) + "L" + (w - b) + " 34H" + b + "Z"}
      />
      <text x={w / 2} y={22.5} fill={tone} fontWeight="500">
        {label}
      </text>
    </g>
  );
}

function Unit({
  c,
  k,
  x,
  y,
  w,
  h,
  children,
}: {
  c: Controls;
  k: number;
  x: number;
  y: number;
  w: number;
  h: number;
  children: ReactNode;
}) {
  const active = c.step === k;
  function key(e: KeyboardEvent<SVGGElement>) {
    const keys: Record<string, number> = {
      ArrowDown: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
    };
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      c.choose(k);
    } else if (e.key in keys || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const count = stages[c.view].length;
      const which =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? count - 1
            : (count + k + keys[e.key]) % count;
      c.choose(which);
      e.currentTarget.ownerSVGElement
        ?.querySelector<SVGGElement>('[data-index="' + which + '"]')
        ?.focus();
    }
  }
  return (
    <g
      transform={"translate(" + x + " " + y + ")"}
      role="button"
      aria-label={"Inspect " + stages[c.view][k]}
      aria-pressed={active}
      data-index={k}
      tabIndex={0}
      className={s.unit}
      onKeyDown={key}
      onClick={() => c.choose(k)}
    >
      <rect width={w} height={h} fill="transparent" pointerEvents="all" />
      <g color={palette[c.view][k]}>{children}</g>
    </g>
  );
}

// The overview and the inset share the same selected tick. The small
// traces at the output are the commands actually sent across this race.
function CommandTrace({ r }: { r: Shot }) {
  const x = (i: number) => 24 + (220 * i) / (tape.frames.length - 1);
  return (
    <g aria-hidden="true" data-preview="gates">
      <path
        d={"M" + x(r.tick) + " 2V67"}
        stroke={ink}
        strokeWidth="1"
        opacity=".65"
      />
      {["Forward", "Lateral", "Vertical"].map((label, i) => {
        const color = [mint, blue, violet][i];
        const y = (v: number) => 13 + i * 22 - 9 * v;
        return (
          <g key={label}>
            <path d={"M24 " + y(0) + "H244"} stroke={rule} />
            <polyline
              points={tape.frames
                .map((f) => x(f.tick) + "," + y(f.applied[i]))
                .join(" ")}
              fill="none"
              stroke={color}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <circle
              cx={x(r.tick)}
              cy={y(r.applied[i])}
              r="3.5"
              fill={color}
              stroke="var(--bg)"
            />
            <text x="265" y={y(0) + 4.5} className={s.small} textAnchor="start">
              {label}
            </text>
            <text
              x="378"
              y={y(0) + 4.5}
              fontSize="13"
              fill={color}
              textAnchor="end"
            >
              {signed(r.applied[i])}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function GateTrace({ r }: { r: Shot }) {
  return (
    <g aria-hidden="true">
      {[r.first, r.second].map((p, i) => {
        const shift =
          p.now && p.center
            ? [p.center[1] - p.now[1], p.center[2] - p.now[2]]
            : null;
        // Both circles are drawn at the same scale. Each pair is centered
        // separately, so a long prediction stays inside its own column.
        const k = shift
          ? Math.min(
              19,
              57 / (1.5 + Math.abs(shift[0])),
              38 / (1.5 + Math.abs(shift[1])),
            )
          : 19;
        const dx = ((shift?.[0] ?? 0) * k) / 2,
          dy = ((shift?.[1] ?? 0) * k) / 2;
        return (
          <g key={i} transform={"translate(" + (40 + 70 * i) + " 23)"}>
            {shift ? (
              <>
                <circle
                  r={k * 0.75}
                  cx={dx}
                  cy={dy}
                  fill="none"
                  stroke={vermilion}
                  strokeWidth="1.25"
                />
                <circle cx={dx} cy={dy} fill={vermilion} r="2" />
                <circle
                  r={k * 0.75}
                  cx={-dx}
                  cy={-dy}
                  fill="none"
                  stroke={blue}
                  strokeWidth="1.4"
                  strokeDasharray="4 2"
                />
                <circle cx={-dx} cy={-dy} fill={blue} r="2" />
              </>
            ) : (
              <text y="4" fill={muted}>
                –
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

function Trajectory({ r }: { r: Shot }) {
  const x0 = r.forecast[0][0],
    y0 = r.forecast[0][1];
  const k = Math.min(
    17,
    108 / Math.max(0.1, ...r.forecast.map((p) => Math.abs(p[0] - x0))),
    15 / Math.max(0.1, ...r.forecast.map((p) => Math.abs(p[1] - y0))),
  );
  const x = (v: number) => 22 + (v - x0) * k,
    y = (v: number) => 24 - (v - y0) * k;
  return (
    <g aria-hidden="true" data-preview="path">
      <polyline
        points={r.forecast.map((p) => x(p[0]) + "," + y(p[1])).join(" ")}
        stroke={gold}
        strokeWidth=".9"
        fill="none"
      />
      {r.forecast.map(([u, v], i) => (
        <circle key={i} cx={x(u)} cy={y(v)} r={1.9} fill={gold} />
      ))}
      <Quad x={22} y={24} scale={0.42} />
    </g>
  );
}

function FlightLoop({ c }: { c: Controls }) {
  const r = c.shot;
  const off = r.tick >= tape.start && r.tick < tape.stop;
  return (
    <>
      <Unit c={c} k={0} x={16} y={405} w={340} h={69}>
        <rect
          x="9"
          y="8"
          width="70"
          height="53"
          stroke="currentColor"
          fill="none"
          strokeWidth="1"
        />
        <Mask r={r} x={11} y={10} width={66} />
        <text x="123" y="30">
          Camera
        </text>
        <text className={s.small} x="123" y="50">
          {off ? "Off" : "112 × 84"}
        </text>
        <Quad x={205} y={35} scale={0.94} />
        <text x="279" y="30">
          Drone state
        </text>
        <text className={s.small} x="279" y="50">
          {digits(r.speed[0], 2)} m/s
        </text>
      </Unit>
      <Arrow id={c.id} d="M96 407V383" />
      <Arrow id={c.id} d="M270 407V383" />
      <Unit c={c} k={1} x={21} y={276} w={150} h={107}>
        <Box w={150} y={73} label="Gate model" />
        <path
          d="M75 73V61M40 61H110M40 61V49M110 61V49"
          fill="none"
          stroke={wire}
        />
        <GateTrace r={r} />
      </Unit>
      <Arrow id={c.id} d="M21 374H8V357H20" />
      <Unit c={c} k={2} x={195} y={276} w={150} h={107}>
        <Box w={150} y={73} label="Flight physics" />
        <path d="M75 73V45" stroke={wire} />
        <Trajectory r={r} />
      </Unit>
      <Arrow id={c.id} d="M96 275V260" />
      <Arrow id={c.id} d="M270 275V269H193V260" />
      <Unit c={c} k={3} x={24} y={226} w={220} h={34}>
        <Box w={220} label="Residual actor" />
      </Unit>
      <Arrow id={c.id} d="M244 243H367V366H346" />
      <text x="306" y="233" className={s.small}>
        Command <tspan fontStyle="italic">u</tspan>
      </text>
      <text x="306" y="261" className={s.small}>
        17 steps
      </text>
      <Arrow id={c.id} d="M134 226V195" />
      <Unit c={c} k={4} x={0} y={0} w={384} h={196}>
        <Box x={24} y={161} w={220} label="Crossing planner" tone={blue} />
        <Arrow id={c.id} d="M134 161V129" />
        <Arrow id={c.id} d="M244 178H326V128" />
        <Box x={279} y={94} w={94} label="Pace net" tone={gold} />
        <Arrow id={c.id} d="M279 111H248" />
        <Box x={12} y={94} w={244} label="Control limits" taper={18} />
        <Arrow id={c.id} d="M134 94V71" />
        <CommandTrace r={r} />
      </Unit>
    </>
  );
}

function TrainingRing({
  values,
  x,
  y,
  tone,
}: {
  values: number[];
  x: number;
  y: number;
  tone: string;
}) {
  const [, dy, dz, radius, room] = values;
  return (
    <g transform={"translate(" + x + " " + y + ")"} aria-hidden="true">
      <circle r={radius * 39} stroke={wire} fill="none" />
      <circle
        r={(radius - 0.1) * 39}
        stroke={muted}
        fill="none"
        strokeDasharray="3 3"
      />
      <circle
        cx={39 * dy}
        cy={-39 * dz}
        r={3.9}
        stroke={tone}
        fill={tone}
        fillOpacity=".45"
      />
      <text y={48} fill={tone} fontSize={14}>
        {signed(100 * room, 1)} cm
      </text>
    </g>
  );
}

function Fitting({ c }: { c: Controls }) {
  const actor = c.view === "actor";
  const p = actor ? tape.actor : tape.pace;
  const x = (i: number) => 49 + (252 * i) / (tape.actor.norms.length - 1);
  const y = (v: number) => 58 - v * 61;
  return (
    <>
      <Unit c={c} k={0} x={39} y={409} w={274} h={63}>
        <Quad x={39} y={32} scale={0.86} />
        <text x="162" y="28">
          {actor ? "Saved state and memory" : "Same state and controller"}
        </text>
        <text className={s.small} x="162" y="49">
          Gate {p.gate} · {stamp(actor ? tape.actor.step : tape.pace.tick)}
        </text>
      </Unit>
      {actor ? (
        <>
          <Arrow id={c.id} d="M176 411V381" />
          <Unit c={c} k={1} x={59} y={346} w={234} h={34}>
            <Box w={234} label="Residual actor" />
          </Unit>
          <Arrow id={c.id} d="M176 346V325H89V300" />
          <Arrow id={c.id} d="M176 325H263V300" />
          <text x="75" y="319" fontStyle="italic">
            u
          </text>
          <text x="299" y="319" fontStyle="italic">
            u⁺, u⁻
          </text>
          <Unit c={c} k={2} x={13} y={212} w={152} h={87}>
            <Box w={152} y={53} label="Flight physics" />
            <text x="76" y="14" className={s.small}>
              7 imagined steps
            </text>
            {Array.from({ length: 7 }, (_, i) => (
              <rect
                key={i}
                x={16 + i * 18}
                y="26"
                width="12"
                height="14"
                stroke="currentColor"
                strokeWidth=".8"
                fill="currentColor"
                fillOpacity={0.09 + 0.035 * i}
              />
            ))}
          </Unit>
          <Unit c={c} k={3} x={187} y={212} w={152} h={87}>
            <Box w={152} y={53} label="Paired flights" />
            <text x="76" y="14" className={s.small}>
              12 MuJoCo steps
            </text>
            {[0, 1].map((j) =>
              Array.from({ length: 12 }, (_, i) => (
                <rect
                  key={j + "-" + i}
                  x={17 + i * 10}
                  y={25 + j * 10}
                  width="7"
                  height="6"
                  stroke={j ? blue : vermilion}
                  strokeWidth=".75"
                  fill={j ? blue : vermilion}
                  fillOpacity={0.3}
                />
              )),
            )}
          </Unit>
          <Arrow id={c.id} d="M89 211V185H132V160" />
          <Arrow id={c.id} d="M263 211V185H220V160" />
          <text x="77" y="177" className={s.small}>
            Flight loss
          </text>
          <text x="278" y="177" className={s.small}>
            Cost slope
          </text>
          <Unit c={c} k={4} x={0} y={0} w={340} h={159}>
            <Box x={42} y={125} w={268} label="Combine gradients" taper={-21} />
            <Arrow id={c.id} d="M176 125V105" />
            <Box x={59} y={70} w={234} label="Update actor" tone={violet} />
            {[0, 1].map((i) => (
              <polyline
                key={i}
                points={tape.actor.norms
                  .map(([a, b, scale], k) => x(k) + "," + y(i ? b * scale : a))
                  .join(" ")}
                stroke={i ? blue : vermilion}
                strokeWidth="1.5"
                fill="none"
                strokeDasharray={i ? "5 3" : undefined}
              />
            ))}
            <text className={s.small} x="176" y="56">
              Gradient norms over 16 rounds
            </text>
          </Unit>
          <Arrow id={c.id} d="M293 87H365V363H294" back />
          <text x="329" y="77" fill={violet}>
            ∇
            <tspan dy="3" fontSize="11">
              θ
            </tspan>
            <tspan dy="-3">J</tspan>
          </text>
        </>
      ) : (
        <>
          <Arrow id={c.id} d="M176 410V391H89V373" />
          <Arrow id={c.id} d="M176 391H263V373" />
          {[p.a, p.b].map((v, i) => (
            <Unit
              c={c}
              key={i}
              k={i + 1}
              x={13 + 174 * i}
              y={216}
              w={152}
              h={156}
            >
              <TrainingRing
                x={76}
                y={37}
                values={v}
                tone={i ? vermilion : blue}
              />
              <text x="76" y="115" className={s.small}>
                {i
                  ? "Add " + tape.pace.value + " for 0.2 s"
                  : "Keep the command"}
              </text>
              <Box
                w={152}
                y={122}
                label={i ? "Change pace" : "Original pace"}
              />
            </Unit>
          ))}
          <Arrow id={c.id} d="M89 215V194H132V173" />
          <Arrow id={c.id} d="M263 215V194H220V173" />
          <text x="57" y="186" className={s.small}>
            1.6 s
          </text>
          <text x="295" y="186" className={s.small}>
            1.6 s
          </text>
          <Unit c={c} k={3} x={42} y={110} w={268} h={63}>
            <Box y={29} w={268} label="Return difference" taper={-21} />
            <text x="134" y="19" fill="currentColor">
              ΔR = {signed(tape.pace.gain, 3)} s
            </text>
          </Unit>
          <Arrow id={c.id} d="M176 110V86" />
          <text className={s.small} x="190" y="102" textAnchor="start">
            Huber loss
          </text>
          <Unit c={c} k={4} x={41} y={0} w={270} h={85}>
            <Box x={18} y={51} w={234} label="Fit the pace network" />
            {tape.pace.predictions.map((v, i) => (
              <g key={i}>
                <path d={"M" + (65 + 140 * i) + " 51v-14"} stroke={wire} />
                <rect
                  x={3 + i * 140}
                  y="4"
                  width="124"
                  height="32"
                  stroke={i ? vermilion : blue}
                  fill={i ? vermilion : blue}
                  fillOpacity=".09"
                />
                <text
                  x={65 + 140 * i}
                  y="25"
                  fontSize="13"
                  fill={i ? vermilion : blue}
                >
                  {i ? "Faster" : "Slower"} {signed(1000 * v, 1)} ms
                </text>
              </g>
            ))}
          </Unit>
        </>
      )}
    </>
  );
}

function Scale({
  width,
  x = 8,
  y = 147,
  metres = 0.5,
}: {
  width: number;
  x?: number;
  y?: number;
  metres?: number;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <path d={"M0 -4v8M0 0h" + width + "m0 -4v8"} stroke={ink} fill="none" />
      <text x={width / 2} y={-10} fontSize="12.5">
        {metres} m
      </text>
    </g>
  );
}
function KeyMark({
  x,
  y,
  color,
  shape,
  text,
}: {
  x: number;
  y: number;
  color: string;
  shape: "ring" | "line" | "dot" | "cross" | "dash";
  text: string;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"} fontSize="13">
      {shape === "ring" ? (
        <circle r="5" stroke={color} fill="none" strokeWidth="2" />
      ) : shape === "cross" ? (
        <path d="M-4-4L4 4M4-4L-4 4" strokeWidth="2" stroke={color} />
      ) : shape === "dot" ? (
        <circle fill={color} r="4.5" />
      ) : (
        <path
          d="M-7 0H7"
          stroke={color}
          strokeWidth="2.3"
          strokeDasharray={shape === "dash" ? "5 2" : undefined}
        />
      )}
      <text x="12" y="4" textAnchor="start">
        {text}
      </text>
    </g>
  );
}
function Point({
  x,
  y,
  second = false,
  color,
}: {
  x: number;
  y: number;
  second?: boolean;
  color?: string;
}) {
  return second ? (
    <circle
      cx={x}
      cy={y}
      r="5"
      stroke="var(--detail)"
      strokeWidth="1.6"
      fill={color ?? blue}
    />
  ) : (
    <g transform={"translate(" + x + " " + y + ")"}>
      <path d="M-4-4L4 4M4-4L-4 4" stroke="var(--detail)" strokeWidth="5" />
      <path d="M-4-4L4 4M4-4L-4 4" stroke={color ?? ink} strokeWidth="2.3" />
    </g>
  );
}
function Arrival({ r, check = false }: { r: Shot; check?: boolean }) {
  const p = r.first;
  if (!p.center || !p.now || !p.offset)
    return (
      <text x="150" y="84">
        No crossing in the preview
      </text>
    );
  const actual = check ? tape.outcome[r.tick] : null;
  const other = actual?.xyz ?? p.now;
  const dy = other[1] - p.center[1],
    dz = other[2] - p.center[2];
  const radius = actual?.radius ?? 0.75;
  const span = Math.max(1.5, 2 * radius);
  const scale = Math.min(
    86,
    145 / (span + Math.abs(dz)),
    218 / (span + Math.abs(dy)),
  );
  const x = 150 + (dy * scale) / 2,
    y = 79 + (dz * scale) / 2;
  const color = actual ? ink : vermilion;
  return (
    <>
      <Scale width={0.5 * scale} />
      <g fill="none" strokeWidth="2">
        <circle
          data-reference={actual ? "recorded" : "estimate"}
          cx={x - dy * scale}
          cy={y - dz * scale}
          r={radius * scale}
          stroke={color}
        />
        <circle
          cx={x}
          cy={y}
          r={0.75 * scale}
          stroke={blue}
          strokeDasharray="6 4"
        />
      </g>
      {actual && (
        <line
          x1={x}
          y1={y}
          x2={x - dy * scale}
          y2={y - dz * scale}
          stroke={ink}
          strokeWidth="1.1"
        />
      )}
      <circle cx={x - dy * scale} cy={y - dz * scale} r="2.6" fill={color} />
      <circle cx={x} cy={y} r="2.6" fill={blue} />
      {actual ? (
        <>
          <KeyMark
            x={38}
            y={172}
            shape="ring"
            color={color}
            text="Logged gate"
          />
          <KeyMark x={174} y={172} shape="dash" color={blue} text="Forecast" />
        </>
      ) : (
        <>
          <Point x={x + p.offset[0] * scale} y={y + p.offset[1] * scale} />
          <KeyMark x={15} y={172} shape="ring" color={color} text="Now" />
          <KeyMark
            x={94}
            y={172}
            shape="dash"
            color={blue}
            text="At crossing"
          />
          <KeyMark x={220} y={172} shape="cross" color={ink} text="Drone" />
        </>
      )}
    </>
  );
}
function Body({ r }: { r: Shot }) {
  // Top view, forward to the right and positive y upwards. The line
  // connects simulated 100 ms states from a single nominal plan.
  const marks = [r.first, r.second].filter((p) => p.center);
  const xs = r.forecast.map((p) => p[0]),
    ys = r.forecast.map((p) => p[1]);
  for (const m of marks) {
    xs.push(m.center![0]);
    ys.push(m.center![1] - 0.75, m.center![1] + 0.75);
  }
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const k = Math.min(
    50,
    256 / Math.max(1, maxX - minX),
    97 / Math.max(1, maxY - minY),
  );
  const x = (u: number) => 150 + (u - (minX + maxX) * 0.5) * k;
  const y = (v: number) => 74 - (v - (minY + maxY) * 0.5) * k;
  return (
    <>
      {marks.map((g) => (
        <g key={g.number}>
          <path
            d={
              "M" +
              x(g.center![0]) +
              " " +
              y(g.center![1] - 0.75) +
              "v" +
              -1.5 * k
            }
            stroke={blue}
            strokeDasharray="3 2"
            strokeWidth="2.5"
          />
          <text x={x(g.center![0])} y={13} fontSize="12.5">
            {g.number}
          </text>
        </g>
      ))}
      <polyline
        fill="none"
        stroke={ink}
        strokeWidth="1.25"
        points={r.forecast.map((p) => x(p[0]) + "," + y(p[1])).join(" ")}
      />
      {r.forecast.map((p, i) => (
        <circle
          key={i}
          cx={x(p[0])}
          cy={y(p[1])}
          r="2.8"
          fill={ink}
          stroke="var(--detail)"
          strokeWidth=".8"
        />
      ))}
      <Quad x={x(r.pose[0])} y={y(r.pose[1])} scale={0.5} />
      <Scale width={k} metres={1} x={13} y={151} />
      <text x="284" y="151" textAnchor="end" fontSize="13">
        1.7 s preview
      </text>
      <KeyMark x={32} y={172} shape="dot" color={ink} text="Every 0.1 s" />
      <KeyMark x={166} y={172} shape="dash" color={blue} text="Gate opening" />
    </>
  );
}
function Commands({ r, limits }: { r: Shot; limits: boolean }) {
  const before = limits ? r.plan : r.nominal;
  const after = limits ? r.applied : r.plan;
  const px = (n: number) => 178 + n * 104;
  return (
    <>
      {[-1, 0, 1].map((n) => (
        <g key={n}>
          <path
            d={"M" + px(n) + " 8v120"}
            stroke={n === 0 ? ink : rule}
            strokeDasharray={n === 0 ? "" : "3 3"}
          />
          <text x={px(n)} y="147" fontSize="13">
            {["−1", "0", "+1"][n + 1]}
          </text>
        </g>
      ))}
      {["Forward", "Lateral", "Vertical"].map((n, i) => (
        <g key={n} transform={"translate(0 " + (24 + 42 * i) + ")"}>
          <text x="2" y="5" textAnchor="start" fontSize="13">
            {n}
          </text>
          {[before[i], after[i]].map((v, j) => (
            <rect
              key={j}
              x={Math.min(px(0), px(v))}
              y={j ? 1 : -10}
              width={104 * Math.abs(v)}
              height="9"
              fill={j ? blue : "#898e97"}
            >
              <title>{n + " " + digits(v, 3)}</title>
            </rect>
          ))}
        </g>
      ))}
      <KeyMark
        x={35}
        y={172}
        shape="line"
        color="#898e97"
        text={limits ? "Planned" : "Actor"}
      />
      <KeyMark
        x={168}
        y={172}
        shape="line"
        color={blue}
        text={limits ? "Applied" : "Planned"}
      />
    </>
  );
}
function Inputs({ r }: { r: Shot }) {
  return (
    <>
      <Mask r={r} x={38} y={2} width={224} />
      <text fontSize={13} x={150} y={186}>
        {r.tick >= tape.start && r.tick < tape.stop
          ? "Forced blackout"
          : r.camera.length === 1
            ? "Blank sensor frame"
            : "112 × 84 pixels"}
      </text>
    </>
  );
}
function Pair({
  actor,
  emphasize = 0,
}: {
  actor: boolean;
  emphasize?: number;
}) {
  const { a, b } = actor ? tape.actor : tape.pace;
  const k = 93,
    x = (y: number) => 150 + y * k,
    y = (z: number) => 78 - z * k;
  const minus = actor ? blue : ink,
    plus = actor ? vermilion : blue;
  const cm = (d: number) => (d >= 0 ? "+" : "") + digits(100 * d, 1) + " cm";
  return (
    <>
      <g fill="none" stroke={ink}>
        <circle cx="150" cy="78" r={a[3] * k} strokeWidth="2" />
        <circle
          cx="150"
          cy="78"
          r={(a[3] - 0.1) * k}
          stroke={muted}
          strokeDasharray="3 3"
        />
      </g>
      <g opacity={emphasize === 2 ? 0.4 : 1}>
        <Point x={x(a[1])} y={y(a[2])} color={minus} />
      </g>
      <g opacity={emphasize === 1 ? 0.4 : 1}>
        <Point x={x(b[1])} y={y(b[2])} color={plus} second />
      </g>
      <Scale width={k / 2} />
      <KeyMark
        x={11}
        y={172}
        shape="cross"
        color={minus}
        text={(actor ? "u⁻" : "Original") + "  " + cm(a[4])}
      />
      <KeyMark
        x={163}
        y={172}
        shape="dot"
        color={plus}
        text={(actor ? "u⁺" : "Forced") + "  " + cm(b[4])}
      />
    </>
  );
}
function Gradients() {
  const points = tape.actor.norms;
  const limits =
    Math.ceil(Math.max(...points.flatMap((p) => [p[0], p[1] * p[2]])) * 2) / 2;
  const x = (k: number) => 39 + (242 * k) / 15,
    y = (v: number) => 136 - (122 * v) / limits;
  return (
    <>
      {[0, 0.5, 1].map((p) => (
        <g key={p}>
          <text x={32} y={y(p * limits) + 4} textAnchor="end" fontSize="13">
            {p * limits}
          </text>
          <path
            d={"M39 " + y(p * limits) + "H282"}
            stroke={rule}
            strokeDasharray="3 3"
          />
        </g>
      ))}
      <path d="M39 11V136H282" fill="none" stroke={ink} />
      {[0, 3, 7, 11, 15].map((k) => (
        <text key={k} x={x(k)} y={151} fontSize="13">
          {k + 1}
        </text>
      ))}
      {[false, true].map((weighted) => (
        <polyline
          key={+weighted}
          fill="none"
          strokeWidth={2}
          stroke={weighted ? blue : vermilion}
          strokeDasharray={weighted ? "5 3" : undefined}
          points={points
            .map(
              ([path, paired, beta], i) =>
                x(i) + "," + y(weighted ? paired * beta : path),
            )
            .join(" ")}
        />
      ))}
      <KeyMark
        x={41}
        y={174}
        shape="line"
        color={vermilion}
        text="Through flight"
      />
      <KeyMark
        x={173}
        y={174}
        shape="dash"
        color={blue}
        text="Paired, scaled"
      />
    </>
  );
}

function signed(n: number, d = 2) {
  return (n > 0 ? "+" : "") + digits(n, d);
}
function Perturbation() {
  const x = (v: number) => 151 + 64 * v;
  return (
    <>
      {[-2, -1, 0, 1, 2].map((n) => (
        <g key={n}>
          <path
            d={"M" + x(n) + " 7v125"}
            stroke={n === 0 ? ink : rule}
            strokeDasharray={n === 0 ? "" : "2 3"}
          />
          <text x={x(n)} y="151" fontSize="13">
            {signed(n, 0)}
          </text>
        </g>
      ))}
      {tape.actor.delta.map((d, i) => (
        <g key={i} transform={"translate(0 " + (26 + i * 44) + ")"}>
          <text x="28" y="5" textAnchor="start" fontSize="13.5">
            {["Forward", "Lateral", "Vertical"][i]}
          </text>
          <path d={"M151 0H" + x(d)} stroke={blue} strokeWidth="9" />
          <text x={x(d) + 7} y="4" textAnchor="start" fontSize="13">
            {signed(d)}
          </text>
        </g>
      ))}
      <text x="150" y="181" fontSize="13.5">
        Difference in commands (u⁺ − u⁻)
      </text>
    </>
  );
}
function CostEstimate() {
  const a = tape.actor;
  const x = (v: number) => 272 + 67 * v;
  return (
    <>
      {[-3, -2, -1, 0].map((n) => (
        <g key={n}>
          <path
            d={"M" + x(n) + " 11v124"}
            stroke={n === 0 ? ink : rule}
            strokeDasharray={n === 0 ? "" : "3 3"}
          />
          <text x={x(n)} y={153} fontSize="13">
            {digits(n, 0)}
          </text>
        </g>
      ))}
      {[a.estimate, a.cost].map((v, i) => (
        <g key={i} transform={"translate(0 " + (31 + 69 * i) + ")"}>
          <text x="18" y="0" fontSize={14} textAnchor="start">
            {i ? "Measured" : "Predicted"}
          </text>
          <text x="254" y="0" fontSize={14} textAnchor="end">
            {digits(v, 3)}
          </text>
          <rect
            x={x(v)}
            y={10}
            width={-v * 67}
            height="14"
            fill={i ? ink : blue}
          />
        </g>
      ))}
      <text x="150" y={181} fontSize="13.5">
        Cost difference (C⁺ − C⁻)
      </text>
    </>
  );
}
function Returns() {
  const a = tape.pace;
  const labels = [
    "Progress",
    "Exit speed",
    "Avoided miss",
    "Clearance",
    "Total",
  ];
  const x = (v: number) => 105 + 38 * v;
  return (
    <>
      <path d="M105 4V154M6 126H294" stroke={ink} />
      {[...a.parts, a.gain].map((v, i) => (
        <g
          key={i}
          transform={"translate(0 " + (17 + i * 30 + (i === 4 ? 6 : 0)) + ")"}
        >
          <text x={6} y={4} fontSize="13.5" textAnchor="start">
            {labels[i]}
          </text>
          <rect
            x={105}
            y={-6}
            width={x(v) - 105}
            height="12"
            fill={i === 4 ? ink : blue}
          />
          <text x="288" y="4" textAnchor="end" fontSize="13.5">
            {signed(v, 3)}
          </text>
        </g>
      ))}
      <text x="150" y="181" fontSize="13.5">
        Change in return, seconds
      </text>
    </>
  );
}
function Proposals() {
  const [lo, hi] = tape.pace.predictions;
  const x = (v: number) => 150 + 6 * v;
  return (
    <>
      <text x="150" y="14" fontSize="13">
        80 inputs → 96 → 64 → 2 outputs
      </text>
      {[-20, -10, 0, 10, 20].map((n) => (
        <g key={n}>
          <path
            d={"M" + x(n) + " 36v90"}
            stroke={n === 0 ? ink : rule}
            strokeDasharray={n === 0 ? "" : "3 3"}
          />
          <text x={x(n)} y="145" fontSize="13">
            {signed(n, 0)}
          </text>
        </g>
      ))}
      <path
        d={"M" + x(5) + " 37v88"}
        stroke={vermilion}
        strokeDasharray="4 2"
        strokeWidth="1.5"
      />
      <text
        x={x(5) + 6}
        y={39}
        textAnchor="start"
        fontSize={12.5}
        fill={vermilion}
      >
        5 ms cutoff
      </text>
      {[1000 * lo, 1000 * hi].map((v, i) => (
        <g key={i} transform={"translate(0 " + (60 + 47 * i) + ")"}>
          <text
            x={i ? 139 : 161}
            y={4}
            fontSize={13}
            textAnchor={i ? "end" : "start"}
          >
            {i ? "Faster" : "Slower"}
          </text>
          <rect
            x={x(Math.min(0, v))}
            y="-9"
            width={Math.abs(v) * 6}
            height="18"
            fill={i ? blue : muted}
          />
          <text x={x(v * 0.5)} y={4} fontSize="13" fill="var(--bg)">
            {signed(v, 1)}
          </text>
        </g>
      ))}
      <text x="150" y="177" fontSize="13.5">
        Predicted change in return, ms
      </text>
    </>
  );
}
function Magnified({ c, check }: { c: Controls; check: boolean }) {
  const { view, step: k, shot: r } = c;
  if (view === "actor") {
    if (k === 1) return <Perturbation />;
    if (k === 2 || k === 4) return <Gradients />;
    if (k === 3) return <CostEstimate />;
    return <Pair actor />;
  }
  if (view === "pace") {
    if (k === 3) return <Returns />;
    if (k === 4) return <Proposals />;
    return <Pair actor={false} emphasize={k} />;
  }
  if (k === 0) return <Inputs r={r} />;
  if (k === 1) return <Arrival r={r} check={check} />;
  if (k === 2) return <Body r={r} />;
  return <Commands r={r} limits={k === 4} />;
}

function CloseUp({
  c,
  check,
  toggle,
}: {
  c: Controls;
  check: boolean;
  toggle: () => void;
}) {
  const { shot: r, view, step: k } = c;
  const p = r.first;
  const gap = r.tick >= tape.start && r.tick < tape.stop;
  const entry = tape.actor;
  const example = tape.pace;
  const offset = p.center && p.now ? p.center[1] - p.now[1] : 0;
  const turn = digits(Math.abs(offset) * 100, 1) + " cm " + dir(offset);
  const early = digits((example.a[0] - example.b[0]) * 1000, 0);
  const change = signed(r.applied[0] - r.plan[0], 3);
  const outcome = view === "race" && k === 1 ? tape.outcome[r.tick] : null;
  const result = check ? outcome : null;
  const corrected =
    result &&
    "At " +
      digits(result.time, 3) +
      " s my forecast was off by " +
      digits(100 * result.plane, 1) +
      " cm in the gate plane and " +
      digits(100 * result.depth, 1) +
      " cm in depth. I crossed " +
      (Math.abs(result.lag) < 0.0005
        ? "on time"
        : digits(1000 * Math.abs(result.lag), 0) +
          " ms " +
          (result.lag < 0 ? "earlier" : "later")) +
      ".";
  const msg = {
    race: [
      [
        "What the camera sees",
        gap
          ? "The image is blank. The simulator still gives me pose, velocity, body rates and motor speeds."
          : r.camera.length === 1
            ? "No pixels in this frame. A dropped image and an empty view look the same."
            : "Each color identifies one gate. I fit a circle to its pixels and use the pose to estimate its center.",
      ],
      [
        "Gate " + p.number + " at arrival",
        corrected ??
          (p.center && p.eta !== null
            ? "I have " +
              digits(p.eta) +
              " s to the crossing. My model puts the gate " +
              turn +
              " of its current center. The cross is the drone’s predicted position."
            : "The next plane is outside this preview, or I have not seen the gate yet. I leave the circle out."),
      ],
      [
        "The next 17 commands",
        "Seen from above, the dots follow one plan. I update the motors and the drone’s position at each step. The blue marks show predicted crossings.",
      ],
      [
        "Actor and crossing plan",
        "I add a learned correction to the controller’s first guess. Then I check the next two crossings. The bars show all three control inputs, each between −1 and 1.",
      ],
      [
        "The command I sent",
        r.changed
          ? "The pace network changed my forward command. After applying the limits, the difference is " +
            change +
            ". I replan in 100 ms."
          : r.blocked
            ? "I couldn’t verify that I’d have room to steer, so I blocked the increase in speed."
            : r.steered
              ? "The steering check changed the request. I send one command and plan again after 100 ms."
              : "No pace change here. I send the first command, fly 20 physics steps and plan again.",
      ],
    ],
    actor: [
      [
        "Two views of gate " + entry.gate,
        "Out of " +
          num(entry.n) +
          " test pairs, " +
          entry.count +
          " split at the same gate. I picked the median clearance change. The dashed line allows 10 cm for the drone.",
      ],
      [
        "One decision, two flights",
        "At " +
          stamp(entry.step) +
          " I nudged one command in opposite directions. The biggest difference was steering. I let the same policy take over after 100 ms.",
      ],
      [
        "Gradient through dynamics",
        "I differentiate seven steps of predicted flight. These are gradient norms at the first update of each training round, seed 62.",
      ],
      [
        "Which change helped?",
        "The sign was right here, but the estimate was far too small. The slope picked the survivor in " +
          entry.right +
          " of the " +
          entry.fail +
          " pairs where only one survived.",
      ],
      [
        "Two gradients, one actor",
        "Each step along the horizontal axis is a training round. I scale the paired gradient, add the flight gradient and penalize drift from the initial actor.",
      ],
    ],
    pace: [
      [
        "Gate " + example.gate + " in training",
        "I saved the state at " +
          stamp(example.tick) +
          ". The same aircraft reaches this gate at two different times. The dashed circle allows 10 cm for the drone.",
      ],
      [
        "Keep the command",
        "The original controller crossed at " +
          digits(example.a[0], 3) +
          " s. The drone missed by " +
          digits(-100 * example.a[4], 1) +
          " cm.",
      ],
      [
        "Ask for more speed",
        "I added " +
          digits(example.value) +
          " for two commands. I got there " +
          early +
          " ms earlier with " +
          digits(100 * example.b[4], 1) +
          " cm to spare.",
      ],
      [
        "What changed?",
        "Avoiding a miss adds two seconds to the return. That explains most of the gain. The actual crossing moved by " +
          early +
          " ms.",
      ],
      [
        "What did it learn?",
        "The network favored more speed on this training sample. My rule would block it because the last sighting was " +
          digits(example.age, 1) +
          " s old.",
      ],
    ],
  }[view][k];
  return (
    <section
      id="blackout-forecast"
      className={s.zoom}
      aria-label="Stage close-up"
      style={{ borderColor: palette[view][k] }}
    >
      <div className={s.focusTitle}>{msg[0]}</div>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 300 191"
        role="img"
        aria-label={msg[0]}
        key={view + k}
      >
        <title>{msg[0]}</title>
        <desc>{msg[1]}</desc>
        <Magnified c={c} check={Boolean(result)} />
      </svg>
      {outcome && (
        <button
          type="button"
          className={s.compare}
          aria-pressed={check}
          onClick={toggle}
        >
          {check ? "Show plan" : "Check error"}
        </button>
      )}
      <div className={s.explain}>{msg[1]}</div>
    </section>
  );
}

function player() {
  return document.querySelector<HTMLVideoElement>(
    'figure[aria-label="Race video"] video',
  );
}
// The recorded decisions belong to lap two, which starts at 7 s.
const lapStart = 7;
const maxTick = tape.frames.length - 1;
function stampFor(i: number) {
  return stamp(i) + (i >= tape.start && i < tape.stop ? ", camera off" : "");
}

// A paused video can paint an adjacent frame after seeking, especially in WebKit.
// On the 10 Hz grid, show the exact frame decoded from the film. The video keeps
// its controls and hit area. If the still fails to load, leave the player alone.
function pinDecision(v: HTMLVideoElement, onTick: (i: number) => void) {
  const race = v.closest("figure");
  const prefix = race?.dataset.framePrefix;
  const embedded = race?.querySelector("script[data-stills]")?.textContent;
  const stills: string[] | null = embedded ? JSON.parse(embedded) : null;
  let target: number | null = null;
  let loading: HTMLImageElement | null = null;
  const release = () => {
    target = null;
    if (loading) loading.onload = null;
    loading = null;
    if (v.dataset.loggedFrame === undefined) return;
    delete v.dataset.loggedFrame;
    for (const key of [
      "background-image",
      "background-size",
      "background-position",
      "background-repeat",
      "object-position",
    ])
      v.style.removeProperty(key);
  };
  const sync = () => {
    if (v.ended || !v.paused) return;
    const t = (target ?? v.currentTime) - lapStart;
    if (t < 0) return;
    onTick(Math.min(maxTick, Math.floor(t * 10 + 1e-5)));
  };
  const seeking = () => {
    // Some decoders already round currentTime by the first seeking event.
    const requested = Number(v.dataset.seekTarget ?? v.currentTime);
    if (v.paused && target === requested) return;
    release();
    if (!v.paused) return;
    target = requested;
    sync();
    const localTime = target - lapStart;
    if (localTime < 0) return;
    const tick = Math.round(10 * localTime);
    if (tick > maxTick || Math.abs(10 * localTime - tick) > 0.02) return;
    const url = prefix ? prefix + tick + ".webp" : stills?.[tick];
    if (!url) return;
    const image = new Image();
    loading = image;
    image.onload = () => {
      if (image !== loading || !v.paused || v.ended) return;
      v.style.backgroundImage = 'url("' + image.src + '")';
      v.style.backgroundSize = "contain";
      v.style.backgroundPosition = "center";
      v.style.backgroundRepeat = "no-repeat";
      v.style.objectPosition = "-200vw 0";
      v.dataset.loggedFrame = String(tick);
    };
    image.src = url;
  };
  const freeze = () => {
    // Auto-pause on scrolling away should not move the diagram.
    if (v.currentTime === 0 || document.hidden || v.seeking) return;
    const box = v.getBoundingClientRect();
    if (box.bottom > 0 && box.top < innerHeight) sync();
  };
  const settled = () => {
    if (v.controls && !v.seeking) delete v.dataset.seekTarget;
    sync();
  };
  v.addEventListener("pause", freeze);
  v.addEventListener("filmseek", seeking);
  v.addEventListener("seeking", seeking);
  v.addEventListener("seeked", settled);
  v.addEventListener("play", release);
  v.addEventListener("ended", release);
  return () => {
    v.removeEventListener("pause", freeze);
    v.removeEventListener("seeking", seeking);
    v.removeEventListener("filmseek", seeking);
    v.removeEventListener("seeked", settled);
    v.removeEventListener("play", release);
    v.removeEventListener("ended", release);
    release();
  };
}

export function StepFigure() {
  const figure = useRef<HTMLElement>(null);
  const [view, setView] = useState<View>("race");
  const [step, setStep] = useState(1);
  const [tick, setTick] = useState(tape.initial);
  const [check, setCheck] = useState(false);
  const [play, setPlay] = useState(false);
  const [canTour, setCanTour] = useState(false);
  const id = "loop-" + useId().replace(/[^\w-]/g, "");
  const shot = tape.frames[tick];
  const off = tick >= tape.start && tick < tape.stop;
  const stride = stages[view].length;
  const position = (delta: number) => (step + delta + stride) % stride;
  function choose(k: number) {
    setStep(k);
    setPlay(false);
  }
  function switchTo(v: View) {
    setView(v);
    choose(v === "race" ? 1 : 0);
  }
  function inspect(i: number) {
    const v = player();
    setTick(i);
    setPlay(false);
    if (!v) return;
    if (!v.paused) {
      const control = v
        .closest("figure")
        ?.querySelector<HTMLButtonElement>(".so-play");
      if (control) control.click();
      else v.pause();
    }
    const t = (lapStart * 10 + i) / 10;
    v.dataset.seekTarget = String(t);
    if (v.dispatchEvent(new Event("filmseek", { cancelable: true })))
      v.currentTime = t;
  }
  useEffect(() => {
    const el = figure.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlay(!motion.matches);
    const pause = () => {
      if (motion.matches) setPlay(false);
    };
    // Jump to the decision or training plot cited in the text.
    const follow = () => {
      const hash = window.location.hash;
      const panel = el.closest("details");
      if (
        panel &&
        [
          "#blackout-forecast",
          "#actor-gradients",
          "#pace-intervention",
        ].includes(hash)
      ) {
        panel.open = true;
      }
      switch (hash) {
        case "#blackout-forecast":
          switchTo("race");
          inspect(tape.mid);
          setCheck(true);
          break;
        case "#actor-gradients":
          setView("actor");
          choose(4);
          break;
        case "#pace-intervention":
          setView("pace");
          choose(4);
          break;
      }
      if (
        panel?.open &&
        [
          "#blackout-forecast",
          "#actor-gradients",
          "#pace-intervention",
        ].includes(hash)
      ) {
        requestAnimationFrame(() =>
          document
            .getElementById(hash.slice(1))
            ?.scrollIntoView({ block: "center", behavior: "instant" }),
        );
      }
    };
    const links = Array.from(
      document.querySelectorAll<HTMLAnchorElement>(
        'a[href="#blackout-forecast"],a[href="#actor-gradients"],a[href="#pace-intervention"]',
      ),
    );
    // A second click on the same URL doesn't fire hashchange.
    const repeat = (event: MouseEvent) => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey)
        return;
      if (
        (event.currentTarget as HTMLAnchorElement).hash === window.location.hash
      )
        follow();
    };
    for (const link of links) link.addEventListener("click", repeat);
    window.addEventListener("hashchange", follow);
    const v = player();
    const disconnect = v ? pinDecision(v, setTick) : null;
    follow();
    // The optional tour pauses offscreen. Flight time is independent of
    // the tour because the video and diagram can be a screen apart.
    let onScreen = false;
    const sync = () => setCanTour(onScreen && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting && entry.intersectionRatio >= 0.25;
        sync();
      },
      { threshold: [0.25] },
    );
    observer.observe(el);
    motion.addEventListener("change", pause);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", follow);
      for (const link of links) link.removeEventListener("click", repeat);
      disconnect?.();
      motion.removeEventListener("change", pause);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  // Track the actual picture at 10 Hz, including while a phone shows
  // only the video. A paused film is handled separately by pinDecision.
  useEffect(() => {
    if (view !== "race") return;
    const v = player();
    if (!v) return;
    let handle: number | undefined;
    let last = -1;
    const update = (time: number) => {
      if (v.paused || v.ended || v.seeking || time < lapStart) return;
      const next = Math.min(maxTick, Math.floor((time - lapStart) * 10 + 1e-5));
      if (next !== last) {
        last = next;
        setTick(next);
      }
    };
    const onTime = () => update(v.currentTime);
    if (typeof v.requestVideoFrameCallback !== "function") {
      v.addEventListener("timeupdate", onTime);
      onTime();
      return () => v.removeEventListener("timeupdate", onTime);
    }
    const nextFrame: VideoFrameRequestCallback = (_, frame) => {
      update(frame.mediaTime);
      handle = v.requestVideoFrameCallback(nextFrame);
    };
    handle = v.requestVideoFrameCallback(nextFrame);
    onTime();
    return () => {
      if (handle !== undefined) v.cancelVideoFrameCallback(handle);
    };
  }, [view]);
  useEffect(() => {
    if (!play || !canTour) return;
    const handle = window.setInterval(
      () => setStep((i) => (i + 1) % stride),
      4600,
    );
    return () => window.clearInterval(handle);
  }, [play, canTour, stride, view]);
  const c = { id, view, step, choose, shot };
  const next = () => choose(position(1)),
    prev = () => choose(position(-1));
  return (
    <figure
      id="flight-inspector"
      ref={figure}
      className={s.figure}
      aria-label="How the controller works"
      data-view={view}
      data-frame={tick}
      data-step={step}
    >
      <div className={s.paper}>
        <div
          className={s.modes}
          role="group"
          aria-label="Flight and training diagrams"
        >
          {modes.map((v, i) => (
            <button
              type="button"
              key={v}
              id={
                v === "actor"
                  ? "actor-gradients"
                  : v === "pace"
                    ? "pace-intervention"
                    : undefined
              }
              onClick={() => switchTo(v)}
              aria-pressed={view === v}
            >
              <span aria-hidden="true">{"ABC"[i]}</span>
              {names[v]}
            </button>
          ))}
        </div>
        <div className={s.panels}>
          <div className={s.map}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              role="group"
              aria-label={names[view] + " stages"}
              viewBox="0 0 384 483"
            >
              <title>{names[view]}</title>
              <desc>
                Read from bottom to top. Select a stage to inspect it. Use the
                arrow keys to move between stages.
              </desc>
              <defs>
                {["flow", "return"].map((t, i) => (
                  <marker
                    key={t}
                    id={id + "-" + t}
                    viewBox="0 0 8 7"
                    markerUnits="userSpaceOnUse"
                    markerHeight={6}
                    markerWidth={7}
                    orient="auto"
                    refX={7.6}
                    refY={3.5}
                  >
                    <path d="M0 0L8 3.5 0 7Z" fill={i ? violet : wire} />
                  </marker>
                ))}
              </defs>
              {view === "race" ? <FlightLoop c={c} /> : <Fitting c={c} />}
            </svg>
            <div
              className={s.stepper}
              role="group"
              aria-label="Explore the diagram"
            >
              <button type="button" onClick={prev} aria-label="Previous stage">
                ←
              </button>
              <button
                type="button"
                onClick={() => setPlay(!play)}
                aria-label={play ? "Pause stages" : "Play stages"}
              >
                <svg
                  viewBox="0 0 14 16"
                  aria-hidden="true"
                  width="12"
                  height="14"
                >
                  <path
                    d={
                      play
                        ? "M2 2h3.3v12H2zM8.7 2H12v12H8.7z"
                        : "M2 1L13 8L2 15Z"
                    }
                    fill="currentColor"
                  />
                </svg>
              </button>
              <button type="button" onClick={next} aria-label="Next stage">
                →
              </button>
              <span aria-live={play ? "off" : "polite"}>
                {step + 1} / {stride}
                <span className={s.sr}> {stages[view][step]}</span>
              </span>
            </div>
          </div>
          <svg className={s.toInset} viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M1 12H22M14 5L22 12L14 19"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
            />
          </svg>
          <CloseUp
            c={c}
            check={check}
            toggle={() => {
              setPlay(false);
              setCheck(!check);
            }}
          />
        </div>
        {view === "race" && (
          <div className={s.scrub}>
            <output aria-label="Decision time">{stamp(tick)}</output>
            <div className={s.scale}>
              <span
                className={s.outage}
                style={{
                  left: (tape.start / maxTick) * 100 + "%",
                  width: ((tape.stop - tape.start) / maxTick) * 100 + "%",
                }}
              />
              <input
                type="range"
                min={0}
                max={maxTick}
                value={tick}
                step={1}
                aria-label="Inspect a flight decision"
                aria-valuetext={stampFor(tick)}
                onChange={(e) => inspect(+e.currentTarget.value)}
              />
            </div>
            <button
              type="button"
              onClick={() => inspect(off ? tape.initial : tape.mid)}
            >
              {off ? "Last image" : "Blackout"}
            </button>
          </div>
        )}
      </div>
      <figcaption>
        {view === "race"
          ? "Times are relative to the start of the second lap."
          : view === "actor"
            ? "Two gradients update the actor."
            : "Paired flights train the pace network."}
      </figcaption>
    </figure>
  );
}

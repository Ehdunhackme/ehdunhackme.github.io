import type { ReactNode } from "react";
import data from "./crazyflie-examples.json";
import results from "./crazyflie-results.json";
import local from "./crazyflie.module.css";
import { ArticleFilm } from "./article-film";

const assets = "/assets/writings/crazyflie";
const blue = "var(--chart-small)",
  orange = "var(--chart-own)",
  gray = "var(--secondary)",
  green = "var(--mint)",
  violet = "var(--chart-large)";
const methods = [
  ["small", "Earlier 96", "#ae8d9f"],
  ["mpc", "MPC", gray],
  ["ppo", "PPO", "var(--chart-medium)"],
  ["dreamer", "DreamerV3", violet],
  ["motion", "BPTT", blue],
  ["flight", "Joint actor", green],
  ["refined", "Joint + plan (ours)", orange],
] as const;
const speeds = results.speeds;
type Plot = (typeof data.plots)[number];

export function Flight() {
  return (
    <figure
      className={local.figure}
      aria-label="Race video"
      data-frame-prefix={assets + "/at-"}
    >
      <div className={local.player}>
        <ArticleFilm
          sound
          file={assets + "/racing"}
          title="Two laps of the same course with Joint + pace"
          aspectRatio={16 / 9}
        />
      </div>
      <figcaption>
        Same course and controller in MuJoCo. The first lap took 6.295 s with
        continuous vision. The second took 7.025 s with a 1.6 s camera blackout.
      </figcaption>
    </figure>
  );
}

export function RecoveryFilm() {
  return (
    <figure className={local.figure} aria-label="Waiting for the next gate">
      <div className={local.player}>
        <ArticleFilm
          file={assets + "/recovery"}
          title="The same race with and without recovery"
          aspectRatio={16 / 9}
        />
      </div>
      <figcaption>
        The drone misses gate {data.wait.gate} on the left. On the right, it
        slows down and finishes.
      </figcaption>
    </figure>
  );
}

function Label({ letter, children }: { letter: string; children: ReactNode }) {
  return (
    <div className={local.label}>
      <b>{letter}</b>
      {children}
    </div>
  );
}
function Key({
  lines,
}: {
  lines: readonly (readonly [string, string, string?])[];
}) {
  return (
    <div className={local.key}>
      {lines.map(([name, c, style]) => (
        <span key={name}>
          <i
            className={
              style === "dash"
                ? local.dashed
                : style === "square"
                  ? local.square
                  : style === "dot"
                    ? local.dotted
                    : undefined
            }
            style={{ borderColor: c }}
          />
          {name}
        </span>
      ))}
    </div>
  );
}

type Scale = (v: number) => number;
function points(n: number, coord: (i: number) => number[]) {
  return Array.from({ length: n }, (_, i) =>
    coord(i)
      .map((x) => x.toFixed(2))
      .join(","),
  ).join(" ");
}

function Trajectory({ p }: { p: Plot }) {
  const x = (v: number) => 34 + ((v + 6) * 175.5) / 14,
    y = (v: number) => 159 - (v + 3) * (135 / 6.5);
  return (
    <svg
      viewBox="0 0 222 200"
      role="img"
      aria-label={
        "Peak lateral speed " +
        p.speed.toFixed(1) +
        " m/s. Median two-gate RMS error " +
        (p.rmse * 100).toFixed(1) +
        " cm."
      }
    >
      <text x="122" y="15" fontWeight="600" fontSize="13">
        {p.speed.toFixed(1)} m/s
      </text>
      {[-6, -4, -2, 0, 2, 4, 6, 8].map((v) => (
        <g key={v}>
          <path className={local.grid} d={"M" + x(v) + " 24V159"} />
          <text x={x(v)} y="174">
            {v}
          </text>
        </g>
      ))}
      {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
        <g key={v}>
          <path className={local.grid} d={"M34 " + y(v) + "h175.5"} />
          <text x="24" y={y(v) + 4}>
            {v}
          </text>
        </g>
      ))}
      <rect x="34" y="24" width="175.5" height="135" className={local.frame} />
      <text x="122" y="192">
        Relative x (m)
      </text>
      <text transform="translate(10 92) rotate(-90)">Relative y (m)</text>
      {(["bank", "truth", "pred"] as const).map((k) =>
        p[k].map((path, idx) => {
          const c = k === "bank" ? gray : idx ? orange : blue;
          return (
            <g key={k + idx}>
              <polyline
                points={points(path.length, (i) => [
                  x(path[i][0]),
                  y(path[i][1]),
                ])}
                stroke={c}
                strokeDasharray={
                  k === "bank" ? "4 3" : k === "pred" ? "1.1 3.6" : undefined
                }
                strokeWidth={k === "bank" ? 1.25 : k === "pred" ? 2.6 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {path.map(
                ([a, b], t) =>
                  t % 5 === 0 && (
                    <circle
                      key={t}
                      cx={x(a)}
                      cy={y(b)}
                      r={k === "pred" ? 2.45 : 1.5}
                      fill={k === "pred" ? "var(--bg)" : c}
                      stroke={c}
                      strokeWidth={k === "pred" ? 1.4 : 0.6}
                    />
                  ),
              )}
            </g>
          );
        }),
      )}
      <g
        transform={"translate(" + x(0) + " " + y(0) + ")"}
        stroke="var(--strong)"
        strokeWidth="2"
        fill="var(--strong)"
      >
        <path d="M-4-4L4 4M4-4L-4 4" />
        {[-4, 4].flatMap((a) =>
          [-4, 4].map((b) => (
            <circle key={a + ":" + b} cx={a} cy={b} r="2.1" />
          )),
        )}
      </g>
    </svg>
  );
}

function Axes({
  x,
  y,
  ticks,
  levels,
  xlabel,
  ylabel,
  children,
  title,
  format = String,
  speed = false,
}: {
  x: Scale;
  y: Scale;
  ticks: number[];
  levels: number[];
  xlabel: string;
  ylabel: string;
  title: string;
  children: ReactNode;
  format?: (n: number) => string;
  speed?: boolean;
}) {
  return (
    <svg viewBox="0 0 324 212" role="img" aria-label={title}>
      {ticks.map((v) => (
        <g key={v}>
          <path d={"M" + x(v) + " 10V169"} className={local.grid} />
          <text x={x(v)} y="185">
            {speed ? v.toFixed(1) : v}
          </text>
        </g>
      ))}
      {levels.map((v) => (
        <g key={v}>
          <path d={"M46 " + y(v) + "H311"} className={local.grid} />
          <text x="40" y={y(v) + 4} textAnchor="end">
            {format(v)}
          </text>
        </g>
      ))}
      <rect className={local.frame} x="46" y="10" width="265" height="159" />
      <text x="180" y="205" fontSize="12.5">
        {xlabel}
      </text>
      <text transform="translate(12 90) rotate(-90)" fontSize="12.5">
        {ylabel}
      </text>
      {children}
    </svg>
  );
}

function Horizon() {
  const log = data.pred["2.0"];
  const x = (v: number) => 46 + v * 132.5,
    y = (cm: number) => 169 - cm * 7.95;
  const lines = [
    [0, "Earlier 320", orange],
    [4, "Filter bank", gray],
    [2, "GRU 320", blue],
  ] as const;
  return (
    <div>
      <Label letter="B">Forecast error at 2 m/s</Label>
      <Key
        lines={lines.map(([k, label, c]) => [label, c, k === 4 ? "dash" : ""])}
      />
      <Axes
        {...{ x, y }}
        ticks={[0, 0.5, 1, 1.5, 2]}
        levels={[0, 5, 10, 15, 20]}
        xlabel="Horizon (s)"
        ylabel="Mean 3D error (cm)"
        title={
          "Two-second forecast error in cm. " +
          lines
            .map(
              ([k, label]) => label + " " + (log[20].mean[k] * 100).toFixed(2),
            )
            .join(". ")
        }
      >
        {lines.map(([k, label, c]) => (
          <g key={k}>
            <polyline
              points={points(log.length, (i) => [
                x(log[i].t),
                y(log[i].mean[k] * 100),
              ])}
              stroke={c}
              strokeWidth="1.9"
              fill="none"
              strokeDasharray={k === 4 ? "5 3" : undefined}
            />
            {log.map(
              ({ mean, t }, i) =>
                i % 2 === 0 && (
                  <g
                    key={t}
                    transform={
                      "translate(" + x(t) + " " + y(mean[k] * 100) + ")"
                    }
                  >
                    <title>
                      {label +
                        " at " +
                        t.toFixed(1) +
                        " s · " +
                        (mean[k] * 100).toFixed(2) +
                        " cm"}
                    </title>
                    {k === 4 ? (
                      <rect x="-2" y="-2" width="4" height="4" fill={c} />
                    ) : (
                      <circle
                        r="2.2"
                        stroke={c}
                        strokeWidth="1.5"
                        fill={k === 0 ? "var(--bg)" : c}
                      />
                    )}
                  </g>
                ),
            )}
          </g>
        ))}
      </Axes>
    </div>
  );
}

function Bars() {
  const x = (speed: number) => 90 + (speed - 1) * 177,
    y = (value: number) => 169 - value * 19.3;
  return (
    <div>
      <Label letter="C">Eight-gate races</Label>
      <Key
        lines={methods.map(([, label, color]) => [label, color, "square"])}
      />
      <Axes
        {...{ x, y }}
        ticks={[1, 1.5, 2]}
        levels={[0, 2, 4, 6, 8]}
        speed
        xlabel="Peak lateral gate speed (m/s)"
        ylabel="Gates passed"
        title="Mean gates cleared by controller. Whiskers show one standard deviation of the five policy means."
      >
        {speeds.flatMap(({ speed, scores }) =>
          methods.map(([id, label, color], i) => {
            const { gates, sd } = scores[id],
              cx = x(speed) + (i - (methods.length - 1) * 0.5) * 10.45;
            return (
              <g key={speed + id} data-model={id}>
                <title>
                  {label +
                    " at " +
                    speed.toFixed(1) +
                    " m/s · " +
                    gates.toFixed(3) +
                    (sd == null ? "" : " ± " + sd.toFixed(3))}
                </title>
                <rect
                  x={cx - 4.55}
                  y={y(gates)}
                  height={169 - y(gates)}
                  width="9.1"
                  fill={color}
                />
                {sd != null && (
                  <path
                    d={
                      "M" +
                      cx +
                      " " +
                      y(gates - sd) +
                      "V" +
                      y(gates + sd) +
                      "m-2.6 0h5.2M" +
                      (cx - 2.6) +
                      " " +
                      y(gates - sd) +
                      "h5.2"
                    }
                    stroke="var(--strong)"
                    strokeWidth="1"
                  />
                )}
              </g>
            );
          }),
        )}
      </Axes>
    </div>
  );
}

export function RacingFigure() {
  const log = data.pred["2.0"][20];
  return (
    <figure
      id="fig-2"
      className={local.figure}
      aria-label="Forecasts and racing"
    >
      <div className={local.paper + " " + local.plot}>
        <Label letter="A">Two seconds without a new measurement</Label>
        <Key
          lines={[
            ["Next gate", blue],
            ["Second gate", orange],
            ["Forecast", blue, "dot"],
            ["Filter bank", gray, "dash"],
          ]}
        />
        <div className={local.paths}>
          {data.plots.map((p) => (
            <Trajectory key={p.speed} p={p} />
          ))}
        </div>
        <div className={local.pair}>
          <Horizon />
          <Bars />
        </div>
      </div>
      <figcaption>
        <strong>Figure 2.</strong> <b>A</b> Solid lines trace the gates. Open
        circles mark forecasts every 0.5 s. <b>B</b> Mean error over {log.n}{" "}
        targets. <b>C</b> Whiskers show one standard deviation across five
        seeds.
      </figcaption>
    </figure>
  );
}

function Density() {
  const { step, hist, n, trials } = data.density;
  const x = (cm: number) => 46 + (265 * cm) / 60,
    y = (value: number) => 169 - 10.6 * value;
  return (
    <div>
      <Label letter="A">Two-second forecast error</Label>
      <Key
        lines={[
          ["Full input", blue, "square"],
          ["Three cues removed", orange, "square"],
        ]}
      />
      <Axes
        {...{ x, y }}
        ticks={[0, 10, 20, 30, 40, 50, 60]}
        levels={[0, 3, 6, 9, 12, 15]}
        xlabel="3D position error (cm)"
        ylabel="Density (1/m)"
        title={
          "Two-centimetre bins for " +
          n +
          " common targets and five training seeds. Density is per metre."
        }
      >
        {[1, 0].map((k) =>
          hist[k].map(
            (v, i) =>
              v > 0 && (
                <rect
                  key={k + ":" + i}
                  x={x(i * step * 100)}
                  width={x(step * 100) - x(0) - 0.22}
                  y={y(v)}
                  height={169 - y(v)}
                  fill={k === 0 ? blue : orange}
                  fillOpacity=".60"
                >
                  <title>
                    {(i * step * 100).toFixed(0) +
                      "–" +
                      ((i + 1) * step * 100).toFixed(0) +
                      " cm · " +
                      Math.round(v * trials * step) +
                      " estimates"}
                  </title>
                </rect>
              ),
          ),
        )}
      </Axes>
    </div>
  );
}
function Crossings() {
  const { flight, hold, n, bins, limit } = data.crossings;
  const size = 132,
    pitch = size / bins;
  const highest = Math.max(...flight.hist.flat(), ...hold.hist.flat());
  const shade = (v: number) => Math.sqrt(v / highest);
  return (
    <div>
      <Label letter="B">First crossing in the gap</Label>
      <div className={local.key}>
        <span>Count per bin</span>
        <span>
          0
          <svg viewBox="0 0 66 9" style={{ width: 66 }} aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
              <rect
                key={i}
                x={6 * i}
                width="6"
                height="9"
                fill="var(--chart-own)"
                opacity={shade((highest * i) / 10)}
              />
            ))}
          </svg>
          {highest}
        </span>
      </div>
      <svg
        viewBox="0 0 324 212"
        role="img"
        aria-label={
          "On " +
          n +
          " common first crossings, " +
          hold.passed +
          " passes with centers held, " +
          flight.passed +
          " with prediction."
        }
      >
        {[hold, flight].map(({ hist, passed }, i) => (
          <g key={i} transform={"translate(" + (i ? 182 : 25) + " 27)"}>
            <text x={size / 2} y="-10" fontWeight="600">
              {i ? "Predicted" : "Held still"}
            </text>
            <rect className={local.frame} width={size} height={size} />
            {[1, 0, -1].map((v) => (
              <g key={v}>
                <text x={(size / 2) * (1 + v / limit)} y={size + 14}>
                  {v}
                </text>
                {i === 0 && (
                  <text
                    x="-5"
                    y={(size / 2) * (1 - v / limit) + 4}
                    textAnchor="end"
                  >
                    {v}
                  </text>
                )}
              </g>
            ))}
            {hist.flatMap((row, j) =>
              row.map(
                (v, k) =>
                  v > 0 && (
                    <rect
                      key={j + ":" + k}
                      fill="var(--chart-own)"
                      x={pitch * k}
                      y={pitch * j}
                      width={pitch + 0.08}
                      height={pitch + 0.08}
                      opacity={shade(v)}
                    >
                      <title>{v + " crossings"}</title>
                    </rect>
                  ),
              ),
            )}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={size / (2 * limit)}
              stroke="var(--chart-small)"
              strokeWidth="1.25"
              fill="none"
            />
            <text x={size / 2} y="171" fontSize="12.5">
              {((100 * passed) / n).toFixed(1)}% inside
            </text>
          </g>
        ))}
        <text transform="translate(9 94) rotate(-90)" fontStyle="italic">
          z
        </text>
        <text x="170" y="185" fontStyle="italic">
          y
        </text>
      </svg>
    </div>
  );
}

const ablations = {
  training: [
    ["motion", "Motion only", blue],
    ["critic", "Value only", orange],
    ["flight", "Both", green],
  ],
  test: [
    ["noaim", "No lead", gray],
    ["staticpos", "Held still", violet],
    ["refined", "Full", orange],
  ],
} as const;
function Contrast({ train }: { train: boolean }) {
  const lines = train ? ablations.training : ablations.test;
  const title = train ? "Retrained reward paths" : "Inference changes";
  const x = (v: number) => 62 + 233 * (v - 1);
  const lo = Math.min(
    ...lines.flatMap(([k]) => speeds.map((q) => q.scores[k].gates)),
  );
  const step =
    [0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 1.5, 2].find(
      (q) => 8 - 4 * q <= lo,
    ) ?? 2;
  const levels = Array.from({ length: 5 }, (_, i) =>
    Number((8 - (4 - i) * step).toFixed(3)),
  );
  const y = (v: number) => 165 - (152 * (v - levels[0])) / (8 - levels[0]);
  return (
    <div>
      <Label letter={train ? "C" : "D"}>{title}</Label>
      <Key lines={lines.map(([, name, c]) => [name, c])} />
      <Axes
        {...{ x, y }}
        ticks={[1, 1.5, 2]}
        levels={levels}
        speed
        xlabel="Peak lateral gate speed (m/s)"
        ylabel="Gates passed"
        title={
          title +
          ". " +
          lines
            .map(
              ([k, label]) =>
                label + " at 2 m/s, " + speeds[2].scores[k].gates.toFixed(2),
            )
            .join(". ")
        }
      >
        {lines.map(([k, label, c], i) => (
          <g key={k} stroke={c} data-model={k}>
            <polyline
              fill="none"
              points={points(3, (j) => [
                x(speeds[j].speed),
                y(speeds[j].scores[k].gates),
              ])}
              strokeWidth={i === 2 ? 2.35 : 1.8}
              strokeDasharray={i === 0 ? "4 2" : undefined}
            />
            {speeds.map(({ speed, scores }) => {
              const { gates } = scores[k];
              return (
                <g
                  key={speed}
                  transform={"translate(" + x(speed) + " " + y(gates) + ")"}
                  fill={i === 2 ? c : "var(--bg)"}
                  strokeWidth="1.7"
                >
                  <title>
                    {label +
                      " at " +
                      speed.toFixed(1) +
                      " m/s · " +
                      gates.toFixed(3)}
                  </title>
                  {i === 0 ? (
                    <circle r="3.5" />
                  ) : i === 1 ? (
                    <rect x="-3" y="-3" width="6" height="6" />
                  ) : (
                    <path d="M0-4L4 3H-4Z" />
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </Axes>
    </div>
  );
}

export function AblationFigure() {
  return (
    <figure id="fig-3" className={local.figure} aria-label="Ablation studies">
      <div className={local.paper + " " + local.plot}>
        <div className={local.pair}>
          <Density />
          <Crossings />
          <Contrast train />
          <Contrast train={false} />
        </div>
      </div>
      <figcaption>
        <strong>Figure 3.</strong> <b>A</b> Forecast error with and without
        depth cues. <b>B</b> Crossings inside the circle pass. <b>C</b>{" "}
        Retrained actors. <b>D</b> Changes at inference only.
      </figcaption>
    </figure>
  );
}

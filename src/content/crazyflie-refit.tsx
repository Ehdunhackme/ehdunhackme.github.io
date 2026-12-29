"use client";

import { useState } from "react";
import { ArticleDisclosure } from "./article-disclosure";
import { Equation } from "./article-equation";
import { Rows, Differences, DeadlineTable } from "./crazyflie-rerun";
import data from "./crazyflie-refit.json";
import styles from "./smollertts.module.css";
import local from "./crazyflie.module.css";

const count = (x: number) => x.toLocaleString("en-US");
const cm = (x: number, p = 2) =>
  Number((100 * x).toFixed(p))
    .toFixed(p)
    .replace("-", "−");
const assets = "/assets/writings/crazyflie/";
const f = data.forecast;
const n = data.layouts * 5;
const config = data.setup.joint;
const report = { method: data.main, name: "Paired RL", sectors: data.sectors };
const actors = [
  ["Paired RL", config],
  ["BPTT update", data.setup.motion],
  ["PPO update", data.setup.policy],
] as const;
const title = (i: number) => {
  const cell = data.panels[i];
  return (
    cell.speed.toFixed(1) +
    " m/s, " +
    (cell.gap ? cell.gap.toFixed(1) + " s off" : "no blackout")
  );
};

function Axes({
  ymax,
  x0,
  x1,
  xticks,
  yticks,
  xlabel,
  ylabel,
}: {
  ymax: number;
  x0: number;
  x1: number;
  xticks: number[];
  yticks: number[];
  xlabel: string;
  ylabel: string;
}) {
  return (
    <>
      {yticks.map((v) => (
        <g key={v}>
          <path
            className={local.grid}
            d={`M47 ${174 - (162 * v) / ymax}h246`}
          />
          <text textAnchor="end" x="40" y={178 - (162 * v) / ymax}>
            {v}
          </text>
        </g>
      ))}
      {xticks.map((v) => (
        <g
          key={v}
          transform={"translate(" + (47 + (246 * (v - x0)) / (x1 - x0)) + " 0)"}
        >
          <path className={local.grid} d="M0 12v162" />
          <text y={192}>{v}</text>
        </g>
      ))}
      <rect className={local.frame} x={47} y={12} width={246} height={162} />
      <text x="170" y="213">
        {xlabel}
      </text>
      <text transform="translate(12 93) rotate(-90)">{ylabel}</text>
    </>
  );
}

const series = [
  { label: "First", id: "next", color: "var(--chart-small)" },
  { label: "Second", id: "second", color: "var(--chart-own)" },
] as const;
const maximum =
  Math.ceil(
    (Math.max(
      ...series.flatMap((s) =>
        f[s.id].horizons.flatMap((t) => [t.methods.shared, t.methods.learned]),
      ),
    ) *
      100) /
      4,
  ) * 4;
const xs = (t: number) => 47 + 123 * t;
const ys = (e: number) => 174 - (16200 * e) / maximum;
function ForecastAxes() {
  return (
    <div>
      <div className={local.label}>
        <b>A</b> Error after the camera cuts out
      </div>
      <div className={local.key}>
        {series.map((q) => (
          <span key={q.id}>
            <i style={{ borderColor: q.color }} />
            {q.label} gate
          </span>
        ))}
        <span>
          <i className={local.dashed} />
          Before fit
        </span>
      </div>
      <svg
        role="img"
        aria-label="Mean gate center error over a two second forecast. The dashed lines use the shared estimate. The solid lines add the numerical fit and learned gain."
        viewBox="0 0 310 221"
      >
        <Axes
          ymax={maximum}
          x0={0}
          x1={2}
          xticks={[0, 0.5, 1, 1.6, 2]}
          yticks={[0, 1, 2, 3, 4].map((y) => (y * maximum) / 4)}
          xlabel="Forecast horizon (s)"
          ylabel="Mean 3D error (cm)"
        />
        {series.map(({ id, color }) =>
          (["shared", "learned"] as const).map((k) => {
            const steps = f[id].horizons;
            return (
              <g key={id + k} data-error-line={id + "-" + k}>
                <polyline
                  fill="none"
                  strokeWidth={1.9}
                  stroke={color}
                  strokeDasharray={k === "shared" ? "5 3" : undefined}
                  points={steps
                    .map((t) => [xs(t.t), ys(t.methods[k])].join(","))
                    .join(" ")}
                />
                {steps.map((t) => (
                  <circle
                    key={t.t}
                    cx={xs(t.t)}
                    cy={ys(t.methods[k])}
                    stroke={color}
                    strokeWidth={1.4}
                    r={2.45}
                    fill={k === "shared" ? "var(--bg)" : color}
                  >
                    <title>{t.t + " s, " + cm(t.methods[k]) + " cm"}</title>
                  </circle>
                ))}
              </g>
            );
          }),
        )}
      </svg>
    </div>
  );
}
const lineup = [
  ["refit", "Paired RL†", "var(--chart-own)", ""],
  ["motion", "BPTT†", "var(--chart-small)", "6 3"],
  ["policy", "PPO†", "var(--chart-medium)", "2 3"],
  ["dreamer", "DreamerV3", "var(--chart-large)", "8 3 2 3"],
] as const;

function FinishAxes() {
  return (
    <div>
      <div className={local.label}>
        <b>B</b> How many finished by each time?
      </div>
      <div className={local.key}>
        {lineup.map(([id, label, color, pattern]) => (
          <span key={id}>
            <i
              className={
                pattern === ""
                  ? undefined
                  : id === "policy"
                    ? local.dotted
                    : local.dashed
              }
              style={{ borderColor: color }}
            />
            {label}
          </span>
        ))}
      </div>
      <svg
        role="img"
        aria-label="Fraction of all starts that finished by each time. Failures stay in the denominator."
        viewBox="0 0 310 221"
      >
        <Axes
          ymax={100}
          x0={5}
          x1={12}
          xticks={[5, 6, 7, 8, 9, 10, 11, 12]}
          yticks={[0, 25, 50, 75, 100]}
          xlabel="Elapsed time (s)"
          ylabel="Starts finished (%)"
        />
        <path
          stroke="#85878b"
          strokeWidth="1"
          strokeDasharray="3 3"
          d="M47 28.2h246"
        />
        {lineup.map(([id, label, color, dash]) => {
          const curve = data.curve.lines.find((z) => z.id === id)!;
          const step = data.curve.tickSeconds;
          const bins = curve.by.slice(5 / step, 12 / step + 1);
          const d = bins
            .map((v, i) => {
              const x = 47 + (246 * i) / (bins.length - 1),
                y = 174 - (162 * v) / curve.n;
              return i === 0 ? `M47 ${y}` : `H${x.toFixed(3)}V${y.toFixed(3)}`;
            })
            .join("");
          return (
            <path
              key={id}
              data-race-curve={id}
              d={d}
              stroke={color}
              strokeWidth="1.9"
              strokeDasharray={dash || undefined}
              strokeLinejoin="round"
              fill="none"
            >
              <title>
                {label +
                  ", " +
                  count(curve.by[8 / step]) +
                  " of " +
                  count(curve.n) +
                  " finished by 8 seconds"}
              </title>
            </path>
          );
        })}
      </svg>
    </div>
  );
}

export function ResultFigure() {
  return (
    <figure className={local.figure} id="fig-5">
      <div className={local.paper + " " + local.plot}>
        <div className={local.pair}>
          <ForecastAxes />
          <FinishAxes />
        </div>
      </div>
      <figcaption>
        <strong>Figure 5.</strong> <b>A</b> Forecast error on{" "}
        {count(f.second.courses)} courses. Solid lines include the radius fit
        and learned correction. <b>B</b> Finish rates over {count(n)} starts per
        controller. † marks the controllers chosen on validation.
      </figcaption>
    </figure>
  );
}

const methodKeys = ["original", "shared", "history", "learned"] as const;
const names = ["GRU", "Shared", "Six", "Gain"];
const map: Record<string, string> = { few: "1–5", middle: "6–12", many: "13+" };
function Errors() {
  const s = f.second;
  const rows = [
    ["First", f.next.last, f.next.n],
    ["Second", s.last, s.n],
    ...f.parts.map((r) => [map[r.quality], r.xy, r.n] as const),
    ["Mixed", f.other.last, f.other.n],
  ] as const;
  return (
    <>
      <table
        className={local.report + " " + local.follow}
        aria-label="Forecast errors after fitting the gate radius"
      >
        <thead>
          <tr>
            <th>
              Gate<span className={local.sub}>or sightings</span>
            </th>
            {names.map((t) => (
              <th key={t}>
                {t}
                <span className={local.sub}>cm</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, x, k]) => {
            const min = Math.min(...methodKeys.map((m) => x.methods[m]));
            return (
              <tr key={label}>
                <th className={local.labelCell} scope="row">
                  {label}
                  <span className={local.sub}>{count(k)} cases</span>
                </th>
                {methodKeys.map((m) => (
                  <td key={m}>
                    <span
                      className={x.methods[m] === min ? local.win : undefined}
                    >
                      {cm(x.methods[m])}
                    </span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        I held the observations fixed and measured mean 3D error at 2 s. “Six”
        accepts the entire fit once I’ve seen a gate six times. “Gain” lets the
        network decide. The three sighting counts split the second row. In
        “Mixed” each gate has its own speed. That changes the speed distribution
        too.
      </p>
      <p>
        On the second gate, the mean change from Shared to Gain was{" "}
        {cm(s.last.delta)} cm, with a paired 95% interval of [
        {s.last.ci.map((x) => cm(x)).join(", ")}]. I also shifted the arrival
        time for a range error at 3.8 m/s. That put {s.arrival.above.shared}{" "}
        errors above 59.5 cm before the fit and {s.arrival.above.learned} after.
        It’s a forecast check. The controller can still change its speed.
      </p>
    </>
  );
}

export function Refit() {
  const s = f.second.last;
  const d = data.diagnostics;
  const hit = d.trace;
  const p = d.passive;
  return (
    <>
      <h4 id="gate-size">How big is the gate?</h4>
      <p>
        My detector assumes every gate has a radius of 75 cm. The simulator
        draws one between 69.5 and 80.5 cm. A small gate looks too far away
        every time I see it. But as I fly toward it, I know how far I’ve moved.
      </p>
      <p>
        I used up to 28 sightings to fit the radius and the swing together. I
        then trained a network with {count(f.parameters)} weights to decide how
        much of that fit to keep. On the second gate, two seconds ahead, my mean
        error fell from {cm(s.methods.shared)} to {cm(s.methods.learned)} cm. I
        got the same number of errors over 59.5 cm either way, {s.above.learned}{" "}
        of {count(f.second.n)}.
      </p>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="Fitting a moving gate from a moving camera"
      >
        <p>
          Let <var>d</var> be the measured range along the track, <var>b</var>{" "}
          the two bearing slopes and <var>e</var> my position at the detection.
          The gate has depth <var>X</var> and transverse position <var>p</var>(
          <var>t</var>) from (1). The radius ratio <var>q</var> scales the
          depth, but cancels out of the slopes. I fit these residuals.
        </p>
        <div className={local.formula} id="eq-9">
          <Equation
            label="Range and bearing residuals"
            latex={String.raw`\begin{aligned}r_x&=X-e_x-qd,\\ r_\perp&=p(t)-e_\perp-b(X-e_x).\end{aligned}`}
          />
          <span>(9)</span>
        </div>
        <p>
          At a fixed frequency I have eight linear unknowns. I{" "}
          <a href="#ref-varpro">eliminated them</a> with a Cholesky solve,
          updated the frequency and recovered the other eight updates. I did
          that twice, weighting distant detections less and penalizing changes
          from the recurrent estimate. The detector smooths consecutive
          measurements, so I first undid its last update using the stored
          velocity.
        </p>
        <p>
          The <a href="#ref-gain">gain network</a> gets 42 features including
          the two residuals’ costs, curvature and how far the bearing moved. I
          used two hidden layers of width 48 and 32. Five sigmoid outputs decide
          how far to move toward the fit in depth, transverse position,
          velocity, swing offset and frequency. Only a detection can update this
          history.
        </p>
        <Errors />
      </ArticleDisclosure>
      <h4 id="delay">Can I still turn in time?</h4>
      <p>
        With 25% more incentive to accelerate, three seeds missed gate{" "}
        {hit.gate} on the same validation course. I replayed the one with the
        most time to react.
      </p>
      <p>
        When the camera came back, I had {Math.round(hit.offset[2] * 1000)} ms
        left. My prediction of the gate’s position at crossing went from{" "}
        {cm(hit.errors[0], 1)} cm off to {cm(hit.errors[1], 1)} cm. One more
        frame got it to <strong>{cm(hit.errors[2], 1)} cm</strong>. I asked for
        maximum sideways correction on both frames. The drone missed by{" "}
        {cm(hit.miss, 1)} cm.
      </p>
      <p>
        I’d assumed I could steer out of trouble from the first command. I also
        tested what happens if the first four commands have to stay fixed.
      </p>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="How much room does a late correction need?"
      >
        <p>
          In Table III’s validation runs, {d.during.misses} of{" "}
          {d.replayed.misses} misses came before the camera returned or less
          than 500 ms later. Those {d.replayed.misses} misses covered{" "}
          {d.replayed.layouts} courses. I used these to design the check, then
          picked the gate {hit.gate} example above from Table IV’s validation
          flights. The other two seeds reached the plane{" "}
          {Math.round(hit.offset[0] * 1000)} and{" "}
          {Math.round(hit.offset[1] * 1000)} ms after camera return. See{" "}
          <code>refit/validation_trace</code> in the{" "}
          <a
            href="https://github.com/Ehdunhackme/Crazyflie-Racing/releases/download/v1.0.0/refit.zip"
            download
          >
            Table IV logs
          </a>
          .
        </p>
        <p>
          For one axis, <var>B</var> maps the remaining steering inputs to
          displacement at the two crossings and <var>b</var> is the correction
          needed there. I allowed the centers to move within predicted error
          bounds <var>q</var>. I wanted the smallest tolerance that still admits
          a steering sequence for every shift in that box.
        </p>
        <div className={local.formula} id="eq-10">
          <Equation
            label="Tolerance needed for recourse with delayed steering"
            latex={String.raw`\rho=\max_{|d|\le q}\;\min_{\|u\|_\infty\le 1}\|b+d-Bu\|_\infty.`}
          />
          <span>(10)</span>
        </div>
        <p>
          The reachable pairs of displacements form a polygon. I expanded it by
          a square of radius ρ and checked whether it covered the box around{" "}
          <var>b</var>. I only needed the axes and the normals to the columns of{" "}
          <var>B</var>. I checked this against a separate linear program. The
          two axes can still interfere through motor limits.
        </p>
        <p>
          On a fixed controller from validation, a 30 cm threshold flagged{" "}
          {p.flags["4"].fail} of {p.misses} misses and {count(p.flags["4"].ok)}{" "}
          of {count(p.cleared)} clean crossings. I checked the 1.1 to 0.5 s
          window before each actual crossing. That window came from looking at
          the misses. In flight I have only the predicted crossing and the time
          since I last saw the gate.
        </p>
      </ArticleDisclosure>
    </>
  );
}

function Setup() {
  const name: Record<string, string> = {
    shared: "Shared",
    learned: "Gain",
    history: "Six",
    original: "GRU",
  };
  const h = data.compute;
  const t = data.timing.refit;
  return (
    <>
      <table
        className={local.report + " " + local.follow}
        aria-label="Settings selected before the final flights"
      >
        <thead>
          <tr>
            <th scope="col">Actor</th>
            <th scope="col">Estimate</th>
            <th scope="col">Early push</th>
            <th scope="col">Brake</th>
          </tr>
        </thead>
        <tbody>
          {actors.map(([label, p]) => (
            <tr key={label}>
              <th scope="row" className={local.labelCell}>
                {label}
              </th>
              <td>{name[p.observer]}</td>
              <td>
                {p.factor}×
                {p.guard && <span className={local.sub}>conditional</span>}
              </td>
              <td>
                {p.lag < 0 ? "Off" : p.lag * 100 + " ms"}
                {p.lag >= 0 && p.stale_only && (
                  <span className={local.sub}>stale only</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        One setting per actor across all five fits. I ranked the settings by
        gates and finishes at 2 m/s with 1.6 s off, then by the same counts
        across all conditions, then by mean finish time. I used{" "}
        {count(h.selection.starts)} validation flights on 1,024 separate
        courses.
      </p>
      <p>
        At 1× I increased the early speed reference by 0.85 m/s and the forward
        correction by 0.28 when I could see two crossings in the preview. The
        conditional version tapers both to zero if the predicted miss distance
        plus the 90th percentile of error rises from 15 to 30 cm. The extra
        brake is separate. I cut the forward request as (10) rose from 24 to 44
        cm. “Stale only” fades that cut in over 0.2 to 0.65 s since detection.
        All settings retain the original motor checks.
      </p>
      <p>
        I used {count(h.counts.joint.full)} weights at inference,{" "}
        {count(h.counts.joint.observerWithReadout)} for the gate model. I
        trained the gains on {count(h.training.train)} prefixes at{" "}
        {count(h.training.updates)} updates per fit. I picked each checkpoint on{" "}
        {count(h.training.valid)} validation prefixes. Fitting and data
        preparation took {(h.training.seconds / 60).toFixed(1)} worker minutes
        on an i5-12500H.
      </p>
      <p>
        The {count(data.starts)} test starts took{" "}
        {(h.races.cpuSeconds / 3600).toFixed(2)} CPU hours. On a single stream
        the median decision took {t.ms[0].toFixed(1)} ms, the 99th percentile{" "}
        {t.ms[2].toFixed(1)} ms. {t.over} of {t.n} took at least 100 ms. I timed
        from the detector output to the control request, excluding the
        simulator, camera processing and radio.{" "}
        <a
          download
          href="https://github.com/Ehdunhackme/Crazyflie-Racing/releases/download/v1.0.0/refit.zip"
        >
          Code, weights and logs
        </a>
        .
      </p>
    </>
  );
}

export function FinalRaces() {
  const [idx, change] = useState(0);
  const panel = data.panels[idx];
  const entrants = panel.rows.filter((r) => data.visible.includes(r.id));
  const rest = panel.rows.filter((r) => !data.visible.includes(r.id));
  const l = panel.lead;
  const ranked = l.leaders.map(
    (id) => panel.rows.find((r) => r.id === id)!.name,
  );
  const top = data.firstGroup.map(
    (id) => data.panels[0].rows.find((r) => r.id === id)!.name,
  );
  return (
    <>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="Speed settings, training and latency"
      >
        <Setup />
      </ArticleDisclosure>
      <div id="table-4" className={local.score}>
        <div className={local.heading}>
          <span>
            <strong>Table IV.</strong> {count(data.layouts)} new courses
          </span>
          <select
            aria-label="Final race conditions"
            className={local.condition}
            value={idx}
            onChange={(e) => change(Number(e.target.value))}
          >
            {data.panels.map((p, i) => (
              <option key={i} value={i}>
                {title(i)}
              </option>
            ))}
          </select>
        </div>
        <div aria-live="polite">
          <Rows title={"Final races at " + title(idx)} runs={entrants} top />
        </div>
        <p className={styles.note}>
          † marks the three controllers I selected on validation. “Shared” uses
          the choices from Table III. Each row has {count(n)} starts. I ranked
          by gates, finishes, then time. Bold marks column leaders before
          rounding. Gates are mean ± SD over five fits. Mean time and forward
          speed use finishers. T<sub>90</sub> includes all starts. A dash means
          fewer than 90% finished.{" "}
          <a
            href="https://github.com/Ehdunhackme/Crazyflie-Racing/raw/refs/heads/main/results/refit-results.csv"
            download
          >
            Download Table IV (CSV)
          </a>
          .
        </p>
        <ArticleDisclosure
          className={styles.disclosure}
          summary="Time, gates and finishes on paired flights"
        >
          <p>
            I subtracted each rival’s time from Paired RL’s on flights both
            finished. A gain is a flight only Paired RL finished. A loss is the
            reverse. I drew 5,000 paired bootstrap samples, resampling courses
            and fits separately and crossing the two. Brackets give 95%
            intervals for each difference.
          </p>
          <Differences
            key={idx}
            rows={panel.rows}
            primary={!idx}
            report={report}
          />
        </ArticleDisclosure>
        {rest.length > 0 && (
          <ArticleDisclosure
            className={styles.disclosure}
            summary="Baseline models and ablations"
          >
            <Rows
              title="Earlier controllers and final interventions"
              runs={rest}
              top={false}
            />
            <p>
              “Prior” uses the three choices from Table II. For the other rows I
              held my selected controller fixed and changed the named component.
              I merged identical configurations. A delay means the number of
              steering commands assumed to be committed before a correction. “No
              allowance” leaves out forecast error in (10). These changes
              required no retraining.
            </p>
          </ArticleDisclosure>
        )}
        <ArticleDisclosure
          className={styles.disclosure}
          summary="Does first place depend on one course?"
        >
          <p data-ranking="">
            Among the same twelve controllers in all six conditions, first place
            at {title(idx)} went to {ranked.join(", ")}. Paired RL ranked{" "}
            {l.rank} of 12. Dropping one course at a time changed the lead{" "}
            {count(l.changes)} times. Paired RL held or shared first in{" "}
            {count(l.layoutLeads)} of {count(data.layouts)} such comparisons and{" "}
            {l.fitLeads} of five when I dropped one fit.
          </p>
          <p>
            The subsets overlap. These counts only tell me how sensitive this
            ranking is to one omission. With all controls included for the main
            test, the top row was {top.join(", ")}.
          </p>
        </ArticleDisclosure>
      </div>
      <DeadlineTable
        later
        report={{ ...report, deadline: data.deadline, primary: data.visible }}
      />
    </>
  );
}

"use client";

import { useState } from "react";
import evidence from "./crazyflie-confirmation.json";
import { ArticleDisclosure } from "./article-disclosure";
import styles from "./smollertts.module.css";
import local from "./crazyflie.module.css";

type Row = {
  id: string;
  name: string;
  nominee: boolean;
  n: number;
  total: number;
  finished: number;
  gates: number;
  gateSD: number;
  pct: number;
  forward: number | null;
  seconds: number | null;
  t90: number | null;
  pair: {
    both: number;
    won: number;
    lost: number;
    delta: number | null;
    timeCI: number[] | null;
    gates: number;
    gateCI: number[];
    finishCI: number[];
    delta90: number | null;
    paired90CI: number[] | null;
  } | null;
};
type SplitData = Record<
  string,
  {
    both: number;
    parts: { through: number; seconds: number | null; ci: number[] | null }[];
  }
>;
type Report = { method: string; name: string; sectors: SplitData };
const count = (n: number) => n.toLocaleString("en-US");
const num = (n: number | null | undefined, d = 3) =>
  n == null ? "—" : n.toFixed(d);
const signed = (a: number | null, d = 0) => {
  if (a == null) return "—";
  const clean = Number(a.toFixed(d));
  return (clean > 0 ? "+" : "") + clean.toFixed(d).replace("-", "−");
};
const intervals = (ci: (number | null)[] | null, scale = 1, d = 0) =>
  ci?.every((x) => x != null)
    ? "[" + ci.map((x) => signed(x! * scale, d)).join(", ") + "]"
    : "—";
const trial = (i: number) => {
  const panel = evidence.panels[i];
  return (
    panel.speed.toFixed(1) +
    " m/s, " +
    (panel.gap ? panel.gap.toFixed(1) + " s off" : "no blackout")
  );
};
const flagged = (r: Row) => (r.nominee ? <sup>†</sup> : null);

export function Rows({
  runs,
  title,
  top,
}: {
  runs: Row[];
  title: string;
  top: boolean;
}) {
  function best(
    k: "total" | "finished" | "t90" | "seconds" | "forward",
    r: Row,
  ) {
    const high = k === "total" || k === "finished" || k === "forward";
    const z = runs.flatMap((v) => (v[k] == null ? [] : [v[k]!]));
    if (!top || !z.length) return undefined;
    return r[k] === (high ? Math.max(...z) : Math.min(...z))
      ? local.win
      : undefined;
  }
  return (
    <table className={local.report + " " + local.follow} aria-label={title}>
      <thead>
        <tr>
          <th scope="col">Controller</th>
          <th scope="col">
            Gates<span className={local.sub}>out of 8</span>
          </th>
          <th scope="col">
            Finished<span className={local.sub}>of {count(runs[0].n)}</span>
          </th>
          <th scope="col" className={local.onlyLarge}>
            Forward<span className={local.sub}>m/s</span>
          </th>
          <th scope="col">
            Time<span className={local.sub}>s</span>
          </th>
          <th scope="col">
            T<sub>90</sub>
            <span className={local.sub}>s</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {runs.map((r) => (
          <tr key={r.id} data-fit={r.id}>
            <th scope="row" className={local.labelCell}>
              {r.name}
              {r.id === "pulse" ? " (ours)" : null}
              {flagged(r)}
            </th>
            <td>
              <span className={best("total", r)}>{num(r.gates, 4)}</span>
              <span className={local.delta}> ± {num(r.gateSD, 4)}</span>
            </td>
            <td>
              <span className={best("finished", r)}>{count(r.finished)}</span>
              <span className={local.sub}>{num(r.pct, 2)}%</span>
            </td>
            <td className={local.onlyLarge}>
              <span className={best("forward", r)}>{num(r.forward, 2)}</span>
            </td>
            <td>
              <span className={best("seconds", r)}>{num(r.seconds)}</span>
              <span className={local.onlySmall}>
                <span className={local.sub}>{num(r.forward, 2)} m/s</span>
              </span>
            </td>
            <td>
              <span className={best("t90", r)}>{num(r.t90)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Splits({ rows, report }: { rows: Row[]; report: Report }) {
  const source = report.sectors;
  return (
    <>
      <table
        className={local.report + " " + local.paired + " " + local.follow}
        aria-label="Paired sector time changes"
      >
        <thead>
          <tr>
            <th scope="col">Against</th>
            {["Start–2", "2–4", "4–6", "6–8"].map((s) => (
              <th key={s} scope="col">
                {s}
                <span className={local.sub}>ms</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((r) => r.id !== report.method)
            .map((r) => {
              const times = source[r.id];
              return (
                <tr key={r.id} data-sector={r.id}>
                  <th className={local.labelCell} scope="row">
                    {r.name}
                    {r.id === "pulse" ? " (ours)" : null}
                    {flagged(r)}
                    <span className={local.sub}>{count(times.both)} pairs</span>
                  </th>
                  {times.parts.map((p) => (
                    <td key={p.through}>
                      {p.seconds == null ? "—" : signed(p.seconds * 1000)}
                      <span className={local.sub}>{intervals(p.ci, 1000)}</span>
                    </td>
                  ))}
                </tr>
              );
            })}
        </tbody>
      </table>
      <p>
        I timed each pair of gates on the same set of common finishes. The four
        differences add up to the time change for the whole race, before
        rounding. The camera can go off at different gates on different courses.
      </p>
    </>
  );
}

export function Differences({
  rows,
  primary,
  report = evidence,
}: {
  rows: Row[];
  primary: boolean;
  report?: Report;
}) {
  const original = report === evidence;
  const [display, setDisplay] = useState("time");
  return (
    <>
      <div className={local.heading}>
        <span>Difference from each controller</span>
        <select
          className={local.condition}
          aria-label={
            original
              ? "Paired race measure"
              : report.method === "pulse"
                ? "Pace race measure"
                : report.method === "refit"
                  ? "Final race measure"
                  : "Shared forecast measure"
          }
          value={display}
          onChange={(e) => setDisplay(e.target.value)}
        >
          <option value="time">Time on shared finishes</option>
          <option value="t90">Time at 90% finishes</option>
          <option value="gates">Gates per start</option>
          {primary && <option value="sectors">Time by gate pair</option>}
        </select>
      </div>
      {display === "sectors" ? (
        <Splits rows={rows} report={report} />
      ) : (
        <table
          className={local.report + " " + local.paired + " " + local.follow}
          aria-label={
            original
              ? "Paired confirmation comparisons"
              : report.method === "pulse"
                ? "Pace paired comparisons"
                : report.method === "refit"
                  ? "Final paired comparisons"
                  : "Shared forecast comparisons"
          }
        >
          <thead>
            <tr>
              <th scope="col">Against</th>
              <th scope="col" className={local.onlyLarge}>
                Both<span className={local.sub}>finished</span>
              </th>
              <th scope="col">
                Gains<span className={local.sub}>vs losses</span>
              </th>
              <th scope="col">
                Δ Finish<span className={local.sub}>points</span>
              </th>
              <th scope="col">
                {display === "gates" ? (
                  "Δ Gates"
                ) : display === "t90" ? (
                  <>
                    Δ T<sub>90</sub>
                  </>
                ) : (
                  "Δ Time"
                )}
                <span className={local.sub}>
                  {display === "gates" ? "per start" : "ms"}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const q = r.pair;
              if (!q) return null;
              return (
                <tr key={r.id} data-against={r.id}>
                  <th scope="row" className={local.labelCell}>
                    {r.name}
                    {r.id === "pulse" ? " (ours)" : null}
                    {flagged(r)}
                    <span className={local.onlySmall}>
                      <span className={local.sub}>{count(q.both)} pairs</span>
                    </span>
                  </th>
                  <td className={local.onlyLarge}>{count(q.both)}</td>
                  <td>
                    {count(q.won)} / {count(q.lost)}
                  </td>
                  <td>
                    {signed((100 * (q.won - q.lost)) / r.n, 2)}
                    <span className={local.sub}>
                      {intervals(q.finishCI, 1, 2)}
                    </span>
                  </td>
                  <td data-estimate={display}>
                    {display === "gates" ? (
                      <>
                        {signed(q.gates, 4)}
                        <span className={local.sub}>
                          {intervals(q.gateCI, 1, 4)}
                        </span>
                      </>
                    ) : display === "t90" ? (
                      <>
                        {q.delta90 == null ? "—" : signed(1000 * q.delta90)}
                        <span className={local.sub}>
                          {intervals(q.paired90CI, 1000)}
                        </span>
                      </>
                    ) : (
                      <>
                        {q.delta == null ? "—" : signed(1000 * q.delta)}
                        <span className={local.sub}>
                          {intervals(q.timeCI, 1000)}
                        </span>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {display === "t90" && (
        <p>
          A missing T<sub>90</sub> means fewer than 90% finished. I show an
          interval only if both controllers reached 90% on all 5,000 draws.
        </p>
      )}
      {display === "gates" && (
        <p>
          A gain of one gate in {count(rows[0].n)} starts moves the average by{" "}
          {(1 / rows[0].n).toFixed(6)}. Positive values favor {report.name}.
        </p>
      )}
    </>
  );
}

export function ConfirmationTable() {
  const [cell, change] = useState(0);
  const trialData = evidence.panels[cell];
  const rows = trialData.rows.filter((r) => evidence.primary.includes(r.id));
  const controls = trialData.rows.filter(
    (r) => !evidence.primary.includes(r.id),
  );
  const label = trial(cell);
  return (
    <div id="table-2" className={local.score}>
      <div className={local.heading}>
        <span>
          <strong>Table II.</strong> 2,048 new courses
        </span>
        <select
          className={local.condition}
          aria-label="Gate speed and blackout on new courses"
          value={cell}
          onChange={(e) => change(Number(e.target.value))}
        >
          {evidence.panels.map((p, i) => (
            <option key={i} value={i}>
              {trial(i)}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite">
        <Rows title={"Confirmation at " + label} runs={rows} top />
      </div>
      <p className={styles.note}>
        I chose the three controllers marked † on validation, one per training
        method. Each row covers five fits on the same courses. Gates are mean ±
        SD across fits. I ranked rows by gates, finishes, then time. Bold marks
        the best value shown in each column before rounding. Speed and mean time
        use finishers. T<sub>90</sub> includes failures. A dash means fewer than
        90% finished.{" "}
        <a
          download
          href="https://github.com/Ehdunhackme/Crazyflie-Racing/raw/refs/heads/main/results/paired-results.csv"
        >
          Download Table II (CSV)
        </a>
        .
      </p>
      <ArticleDisclosure
        className={styles.disclosure}
        summary={"Paired results against " + evidence.name}
      >
        <p>
          Gains are flights {evidence.name} finished and the other controller
          lost. Losses are the reverse. I subtracted the other controller’s time
          from mine on common finishes. Negative times favor {evidence.name}.
        </p>
        <Differences key={cell} primary={cell === 0} rows={rows} />
        <p>
          Brackets give marginal 95% intervals from 5,000 paired draws. I
          resampled course IDs and training seeds independently and kept all
          their combinations. The number of independent layouts is 2,048. The
          archive includes the five time differences by seed and estimates
          leaving out one fit at a time.
        </p>
      </ArticleDisclosure>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="All other controllers and ablations"
      >
        <p>
          These are the remaining {controls.length} rows at {label}. I kept
          every checkpoint fixed across the six conditions. “Same preview”
          switches an actor to the settings chosen for Paired RL. I ran those
          extra comparisons only at 2 m/s and 1.6 s, and only when the settings
          differed.
        </p>
        <Rows
          title={"Further controls at " + label}
          runs={controls}
          top={false}
        />
        <p>
          “Student + cap” adds the climb limit to the first imitation policy.
          “Imitation” includes the second round of imitation learning. “Remove
          cap” keeps the Paired RL weights. “Remove box” keeps the tuned planner
          settings. Both still clip the final commands in the simulator.
        </p>
        <p>
          “Path only” and “Cost only” retrain with one gradient removed. “Same
          start, PPO” retrains with PPO from the same imitation weights. “BPTT
          update” and “PPO update” each start from their own teacher’s student.
          I give the matched results and times for every row in the{" "}
          <a
            href="https://github.com/Ehdunhackme/Crazyflie-Racing/releases/download/v1.0.0/confirmation.zip"
            download
          >
            confirmation archive
          </a>
          .
        </p>
      </ArticleDisclosure>
    </div>
  );
}

type DeadlineReport = Pick<
  typeof evidence,
  "deadline" | "primary" | "method" | "name"
>;
export function DeadlineTable({
  report = evidence,
  later = false,
}: {
  report?: DeadlineReport;
  later?: boolean;
}) {
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary={
        later
          ? report.method === "pulse"
            ? "Eight seconds on the Table V courses"
            : report.method === "refit"
              ? "Eight seconds on the final courses"
              : "Eight seconds on the Table III courses"
          : "Which courses could all five fits finish in eight seconds?"
      }
    >
      <p>
        I allowed one second per gate. Each cell counts a finish by 8.000 s. I
        set this deadline before the new races. The left count covers all{" "}
        {count(5 * report.deadline[0].n)} starts. The right count requires every
        fit to finish the same course on time. Here I used only 2 m/s with the
        1.6 s outage.
      </p>
      <table
        className={local.report + " " + local.paired + " " + local.follow}
        aria-label={
          report.method === "pulse"
            ? "Pace deadline results"
            : report.method === "refit"
              ? "Final deadline results"
              : later
                ? "Shared model at eight seconds"
                : "Eight-second completion check"
        }
      >
        <thead>
          <tr>
            <th scope="col">Controller</th>
            <th scope="col">
              Starts
              <span className={local.sub}>
                of {count(5 * report.deadline[0].n)}
              </span>
            </th>
            <th scope="col">
              All five
              <span className={local.sub}>
                of {count(report.deadline[0].n)}
              </span>
            </th>
            <th scope="col">
              Gains<span className={local.sub}>vs losses</span>
            </th>
            <th scope="col" className={local.onlyLarge}>
              Adjusted <i>p</i>
            </th>
          </tr>
        </thead>
        <tbody>
          {report.deadline
            .filter((r) => report.primary.includes(r.id))
            .map((r) => (
              <tr key={r.id}>
                <th scope="row" className={local.labelCell}>
                  {r.name}
                </th>
                <td>{count(r.count)}</td>
                <td>{count(r.right)}</td>
                <td>
                  {r.id === report.method
                    ? "—"
                    : count(r.wins) + " / " + count(r.losses)}
                  {r.id !== report.method && (
                    <span className={local.onlySmall}>
                      <span className={local.sub}>
                        <i>p</i>
                        {Number(r.holm) < 0.001
                          ? " < .001"
                          : " = " + num(Number(r.holm))}
                      </span>
                    </span>
                  )}
                </td>
                <td className={local.onlyLarge}>
                  {r.id === report.method
                    ? "—"
                    : Number(r.holm) < 0.001
                      ? "<0.001"
                      : num(Number(r.holm))}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      <p>
        Gains and losses compare the all-five result on each course. A gain
        means all five {report.name} fits made the deadline and at least one
        rival fit missed it. A loss is the reverse. I used an exact two-sided{" "}
        <a href="https://www.statsmodels.org/stable/_modules/statsmodels/stats/contingency_tables.html">
          McNemar test
        </a>{" "}
        with a{" "}
        <a href="https://stat.ethz.ch/R-manual/R-devel/RHOME/library/stats/html/p.adjust.html">
          Holm correction
        </a>{" "}
        across all {report.deadline.length - 1} comparisons, including controls.
        This answers a question about these five sets of weights. I can’t use it
        to predict the result of retraining.
      </p>
    </ArticleDisclosure>
  );
}

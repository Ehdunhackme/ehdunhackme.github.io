"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import results from "./crazyflie-results.json";
import { ArticleDisclosure } from "./article-disclosure";
import { mountDisclosure } from "./live/disclosure.mjs";
import styles from "./smollertts.module.css";
import local from "./crazyflie.module.css";

export function RaceNotes({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (panel.current) return mountDisclosure(panel.current);
  }, []);
  return (
    <details ref={panel} className={styles.disclosure + " " + local.raceNotes}>
      <summary>
        <span>Table {number}. </span>
        <span>{title}</span>
      </summary>
      <div className="disclosure-body">{children}</div>
    </details>
  );
}

// A bookmark may point past several closed summaries, e.g. to an equation.
export function ExperimentNotes({ children }: { children: ReactNode }) {
  const notes = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = notes.current;
    const article = section?.closest("article");
    if (!section || !article) return;

    const reveal = (hash: string) => {
      const target = document.getElementById(hash.slice(1));
      if (!target || !section.contains(target)) return;
      for (
        let node = target.parentElement;
        node && node !== section;
        node = node.parentElement
      ) {
        if (node instanceof HTMLDetailsElement) node.open = true;
      }
      return target;
    };
    const visit = () =>
      reveal(location.hash)?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>('a[href^="#"]')
          : null;
      // Open before native navigation, including a second click on the same hash.
      if (link) reveal(link.hash);
    };
    visit();
    article.addEventListener("click", onClick);
    window.addEventListener("hashchange", visit);
    return () => {
      article.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", visit);
    };
  }, []);
  return (
    <section ref={notes} className={local.notes} aria-labelledby="notes">
      {children}
    </section>
  );
}

// Individually chosen settings. A row is omitted when it duplicates the common plan.
const selected = [
  ["rankppo", "PPO tuned"],
  ["rankmotion", "BPTT tuned"],
] as const;

const rows = [
  ["small", "Earlier 96"],
  ["previous", "Prior planner"],
  ["mpc", "MPC"],
  ["reliable", "MPC, slower"],
  ["ppo", "PPO"],
  ["dreamer", "DreamerV3"],
  ["motion", "BPTT"],
  ["flight", "Joint actor"],

  ...selected,
  ["awareppo", "PPO + plan"],
  ["awaremotion", "BPTT + plan"],
  ["refined", "Joint + plan"],
] as const;

const intermediate = [
  ["imitateppo", "PPO student"],
  ["imitatemotion", "BPTT student"],
  ["imitate", "Joint student"],
  ["tunedppo", "PPO + v1"],
  ["tunedmotion", "BPTT + v1"],
  ["firstplan", "Joint + v1"],
] as const;
const controls = [
  ...intermediate,
  ["stock", "Original PPO"],
  ["initial", "Warm start"],
  ["legacy", "Earlier 320"],
  ["width", "GRU 96"],
  ["critic", "Value only"],
  ["fixed", "Fixed gains"],
  ["direct", "No solve"],
  ["planinitial", "Warm + plan"],
  ["planppo", "Swap in PPO"],
  ["planmotion", "Motion only"],
  ["plancritic", "Value + plan"],
  ["planwidth", "96 + plan"],
  ["staticpos", "Hold centers"],
  ["noaim", "No lead"],
  ["nobias", "No correction for drift"],
  ["noage", "No age penalty"],
  ["noguard", "No tilt check"],
  ["norisk", "No uncertainty check"],
  ["fittedhead", "Error head, tuned"],
  ["learned", "Error head"],
  ["sameclock", "Head, no shift"],
  ["noanchor", "No pull to center"],
  ["nolateral", "No turn brake"],
  ["noprogress", "No progress term"],
  ["nocruise", "No approach cap"],
  ["noprior", "No spacing check"],
  ["noclimb", "No climb check"],
  ["oldjoint", "Joint, earlier plan"],
  ["oldppo", "PPO, earlier plan"],
  ["oldmotion", "BPTT, earlier plan"],
] as const;
type Race = (typeof results.speeds)[number];
type Row = (typeof rows)[number] | (typeof controls)[number];
const count = (n: number) => n.toLocaleString("en-US");
const num = (n: number | null | undefined, d = 2) =>
  n == null ? "—" : n.toFixed(d);
const signed = (n: number, d: number) =>
  (n > 0 ? "+" : "") + n.toFixed(d).replace("-", "−");
const interval = (a: number[] | null, d: number) =>
  a ? "[" + a.map((n) => n.toFixed(d).replace("-", "−")).join(", ") + "]" : "—";

function PairedTable({ paired }: Race) {
  return (
    <>
      <table
        className={local.report + " " + local.paired + " " + local.effects}
        aria-label="Paired effects"
      >
        <thead>
          <tr>
            <th>Against</th>
            <th className={local.onlyLarge}>
              Both<span className={local.sub}>finish</span>
            </th>
            <th>
              Δ Gates<span className={local.sub}>out of 8</span>
            </th>
            <th>
              Δ Finish<span className={local.sub}>points</span>
            </th>
            <th>
              Δ Time<span className={local.sub}>seconds</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {[...rows, ...intermediate].map(([id, name]) => {
            if (id === "refined") return null;
            const d = paired[id];
            return (
              <tr
                key={id}
                className={
                  id === "tunedppo" || id === "imitateppo" || id === "awareppo"
                    ? local.split
                    : undefined
                }
              >
                <th scope="row" className={local.labelCell}>
                  {name}
                  <span className={local.onlySmall}>
                    <span className={local.sub}>{count(d.both)} pairs</span>
                  </span>
                </th>
                <td className={local.onlyLarge}>{count(d.both)}</td>
                <td>
                  {signed(d.gateDiff, 4)}
                  <span className={local.sub}>{interval(d.gateCI, 4)}</span>
                </td>
                <td>
                  {signed(d.finishDiff, 2)}
                  <span className={local.sub}>{interval(d.finishCI, 2)}</span>
                </td>
                <td>
                  {d.delta == null ? "—" : signed(d.delta, 3)}
                  <span className={local.sub}>{interval(d.timeCI, 3)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        I subtracted each controller’s result from joint + plan. Higher is
        better for gates and finishes. A negative time means my controller was
        faster on the starts both finished.
      </p>
      <p>
        I drew five seed indices and 512 layout indices independently with
        replacement. I took every combination and used the same sample for both
        controllers. Brackets show the middle 95% of 5,000 draws for each
        comparison.
      </p>
    </>
  );
}

function Scores({
  race,
  list,
  rank,
}: {
  race: Race;
  list: readonly Row[];
  rank?: boolean;
}) {
  const all = list.map(([id]) => race.scores[id]);
  function win(
    key: "pct" | "gates" | "t90" | "forward" | "seconds",
    value: number | null,
  ) {
    if (!rank || value == null) return undefined;
    const values = all.map((r) => r[key]).filter((n): n is number => n != null);
    const best =
      key === "seconds" || key === "t90"
        ? Math.min(...values)
        : Math.max(...values);
    return best === value ? local.win : undefined;
  }
  return (
    <div className={local.tableWrap}>
      <table
        className={local.report}
        aria-label={
          (rank ? "Race results" : "Control experiments") +
          " at " +
          race.speed.toFixed(1) +
          " m/s"
        }
      >
        <thead>
          <tr>
            <th>Controller</th>
            <th>
              Gates<span className={local.sub}>out of 8</span>
            </th>
            <th>
              Finished<span className={local.sub}>of starts</span>
            </th>
            <th className={local.onlyLarge}>
              Forward<span className={local.sub}>m/s</span>
            </th>
            <th>
              Time<span className={local.sub}>s</span>
            </th>
            <th>
              T<sub>90</sub>
              <span className={local.sub}>s</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {list.map(([id, name]) => {
            const r = race.scores[id];
            const split = [
              "mpc",
              "imitateppo",
              "tunedppo",
              "rankppo",
              "awareppo",
              "stock",
              "fixed",
              "planinitial",
              "staticpos",
              "oldjoint",
            ].includes(id);
            return (
              <tr
                key={id}
                data-actor={id}
                className={split ? local.split : undefined}
              >
                <th scope="row" className={local.labelCell}>
                  {name}
                </th>
                <td>
                  <span className={win("gates", r.gates)}>
                    {num(r.gates, 4)}
                  </span>
                  {r.sd != null && (
                    <span className={local.delta}> ± {num(r.sd, 4)}</span>
                  )}
                </td>
                <td>
                  <span className={win("pct", r.pct)}>{num(r.pct, 2)}%</span>
                  <span className={local.sub}>
                    {count(r.finished)}/{count(r.n)}
                  </span>
                </td>
                <td className={local.onlyLarge}>
                  <span className={win("forward", r.forward)}>
                    {num(r.forward)}
                  </span>
                </td>
                <td>
                  <span className={win("seconds", r.seconds)}>
                    {num(r.seconds)}
                  </span>
                  <span className={local.onlySmall}>
                    <span className={local.sub}>{num(r.forward)} m/s</span>
                  </span>
                </td>
                <td>
                  <span className={win("t90", r.t90)}>{num(r.t90)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Comparison() {
  const [selected, setSelected] = useState(2);
  const at = results.speeds[selected];
  return (
    <div id="table-1" className={local.score}>
      <div className={local.heading}>
        <span>
          <strong>Table I.</strong> Eight gates, 1.6 s blackout
        </span>
        <div
          className={styles.metricSwitch}
          role="group"
          aria-label="Peak lateral gate speed"
        >
          {results.speeds.map(({ speed }, i) => (
            <button
              type="button"
              key={speed}
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
            >
              {speed.toFixed(1)} m/s
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        <Scores race={at} list={rows} rank />
      </div>
      <p className={styles.note}>
        Five seeds on the same 512 layouts. “+ plan” uses my planning settings.
        “Tuned” picks settings separately for each actor. Gates are mean ± SD
        across seeds. Only the observer varies for MPC. Speed and mean time use
        finishers. T<sub>90</sub> counts all starts. A dash means fewer than 90%
        finished. Bold marks the best unrounded value in each column.
      </p>
      <ArticleDisclosure
        className={styles.disclosure}
        summary={
          "Paired differences and 95% intervals at " +
          at.speed.toFixed(1) +
          " m/s"
        }
      >
        <PairedTable {...at} />
      </ArticleDisclosure>
      <ArticleDisclosure
        className={styles.disclosure}
        summary={
          "Students, earlier planners and control experiments at " +
          at.speed.toFixed(1) +
          " m/s"
        }
      >
        <p>
          I trained the three students to copy the planned commands, then ran
          them without the planner. The v1 rows use my first version of the
          planner.
        </p>
        <Scores race={at} list={controls} />
        <p>
          The original PPO reads the simulator’s built-in tracker and runs once
          per layout. Warm start adds the new gate model and a linear
          correction. Earlier 320 is my first large model. GRU 96 is a width
          control with the same data, loss and update count as the new GRU 320.
        </p>
        <p>
          Fixed gains uses the initial 16 settings. No solve skips the crossing
          correction. In the next five rows I keep my feedback gains and change
          the actor or observer. For GRU 96 I refit both the observer and the
          actor. The next rows change what runs at inference. “Error head” uses
          a network to estimate error in place of the count table. “Head, no
          shift” changes the target to error at a fixed time. “Error head,
          tuned” also gets its own choice of speed settings. The last three rows
          use the planner before the spacing and climb checks.
        </p>
      </ArticleDisclosure>
    </div>
  );
}

const pct = (n: number) => n.toFixed(2) + "%";

export function GapTable() {
  const baselines = [
    ["mpc", "MPC"],
    ["reliable", "MPC, slower"],
    ["ppo", "PPO"],
    ["dreamer", "DreamerV3"],
    ["motion", "BPTT"],
    ["flight", "Joint actor"],
    ["imitateppo", "PPO student"],
    ["imitatemotion", "BPTT student"],
    ["imitate", "Joint student"],
    ["tunedppo", "PPO + v1"],
    ["tunedmotion", "BPTT + v1"],
    ["firstplan", "Joint + v1"],
    ...selected,
    ["awareppo", "PPO + plan"],
    ["awaremotion", "BPTT + plan"],
    ["refined", "Joint + plan"],
    ["fittedhead", "Error head"],
  ] as const;
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="What happens if I leave the camera off longer?"
    >
      <p>
        I kept the same 512 layouts and five seeds. At zero seconds the camera
        still drops individual frames. My feedback search included 2 s outages,
        so that last column tests a longer gap than the actor saw during
        training.
      </p>
      {[results.gaps, results.original].map((sweep, i) => (
        <table
          key={i}
          className={local.report + " " + local.paired + " " + local.outages}
          aria-label={
            i ? "Finish rates at original speeds" : "Finish rates at 2 m/s"
          }
        >
          <caption>
            {i
              ? "Original gate speeds (0.28–1.07 m/s)"
              : "Peak lateral gate speed of 2 m/s"}
          </caption>
          <thead>
            <tr>
              <th>Controller</th>
              {sweep.map((d) => (
                <th key={d.gap}>{d.gap.toFixed(1)} s</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {baselines.map(([id, name]) => (
              <tr
                key={id}
                className={
                  id === "tunedppo" || id === "imitateppo" || id === "awareppo"
                    ? local.split
                    : undefined
                }
              >
                <th scope="row" className={local.labelCell}>
                  {name}
                </th>
                {sweep.map((d) => (
                  <td
                    key={d.gap}
                    title={
                      count(d.scores[id].finished) +
                      " of " +
                      count(d.scores[id].n)
                    }
                  >
                    {pct(d.scores[id].pct)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      <p>
        Each cell is the percentage of 2,560 starts that finished. The original
        tracks sample a frequency and amplitude per gate. For the speed sweep I
        kept the amplitudes and set the frequency to peak speed divided by
        lateral amplitude.
      </p>
    </ArticleDisclosure>
  );
}

const finalists = [
  ["tunedppo", "PPO + v1"],
  ["tunedmotion", "BPTT + v1"],
  ["firstplan", "Joint + v1"],
  ...selected,
  ["awareppo", "PPO + plan"],
  ["awaremotion", "BPTT + plan"],
  ["fittedhead", "Head tuned"],
  ["refined", "Joint + plan"],
] as const;

export function ExtraRaces() {
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="Checking the result on 1,536 more courses"
    >
      <p>
        I reserved these layouts before opening the main test. I used the same
        five fits, new layouts and the same 2 m/s peak gate speed. Each row
        covers 7,680 starts. I kept this check separate from Table I.
      </p>
      {results.revision.verification.map((panel) => (
        <table
          key={panel.gap}
          className={local.report + " " + local.paired}
          aria-label={
            "Additional races at " + panel.gap.toFixed(1) + " seconds"
          }
        >
          <caption>Camera off for {panel.gap.toFixed(1)} s</caption>
          <thead>
            <tr>
              <th>Controller</th>
              <th>
                Gates<span className={local.sub}>out of 8</span>
              </th>
              <th>
                Finished<span className={local.sub}>of 7,680</span>
              </th>
              <th className={local.onlyLarge}>
                Time<span className={local.sub}>s</span>
              </th>
              <th>
                T<sub>90</sub>
                <span className={local.sub}>s</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {finalists.map(([id, label]) => {
              const d = panel.stats[id];
              const best = (stat: "gates" | "finished" | "mean" | "t90") => {
                const xs = finalists.flatMap(([k]) =>
                  panel.stats[k][stat] === null ? [] : [panel.stats[k][stat]!],
                );
                const opt = (
                  stat === "gates" || stat === "finished" ? Math.max : Math.min
                )(...xs);
                return d[stat] === opt ? local.win : undefined;
              };
              return (
                <tr
                  key={id}
                  data-name={id}
                  className={id === "awareppo" ? local.split : undefined}
                >
                  <th scope="row" className={local.labelCell}>
                    {label}
                  </th>
                  <td>
                    <span className={best("gates")}>{num(d.gates, 4)}</span>
                  </td>
                  <td>
                    <span className={best("finished")}>
                      {count(d.finished)}
                    </span>
                    <span className={local.sub}>
                      {num((d.finished * 100) / d.n, 2)}%
                    </span>
                  </td>
                  <td className={local.onlyLarge}>
                    <span className={best("mean")}>{num(d.mean, 3)}</span>
                  </td>
                  <td>
                    <span className={best("t90")}>{num(d.t90, 3)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
      <p>
        At 1.6 s the tuned BPTT controller finished one more race than I did. I
        cleared{" "}
        {results.revision.verification[0].stats.refined.total -
          results.revision.verification[0].stats.rankmotion.total}{" "}
        more gates. A miss at gate eight costs one gate. A miss at gate two
        costs seven. I kept the same ranking rule for both tables.
      </p>
      <p>
        For each row below I subtracted that controller’s time from mine on
        common finishes. I resampled seeds and courses together for both
        policies. Negative values favor the joint actor. Brackets give 95%
        intervals.
      </p>
      <table
        className={local.report + " " + local.paired}
        aria-label="Time differences on additional races"
      >
        <thead>
          <tr>
            <th>Against</th>
            {results.revision.verification.map((panel) => (
              <th key={panel.gap}>Δ at {panel.gap.toFixed(1)} s</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {finalists.map(([id, label]) =>
            id === "refined" ? null : (
              <tr key={id}>
                <th scope="row" className={local.labelCell}>
                  {label}
                </th>
                {results.revision.verification.map((panel) => {
                  const d = panel.stats[id];
                  return (
                    <td key={panel.gap}>
                      {signed(d.dt, 3)} s
                      <span className={local.sub}>{interval(d.timeCI, 3)}</span>
                      <span className={local.sub}>{count(d.pairs)} pairs</span>
                    </td>
                  );
                })}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </ArticleDisclosure>
  );
}

const swingControls = [
  ["firstplan", "Joint + v1"],
  ["awareppo", "PPO + plan"],
  ["awaremotion", "BPTT + plan"],
  ["noanchor", "No pull to center"],
  ["learned", "Error head"],
  ["fittedhead", "Head tuned"],
  ...selected,
  ["refined", "Joint + plan"],
] as const;

export function Excursions() {
  const { panels, effect } = results.revision.excursion;
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="Same speed, wider swings"
    >
      <p>
        I ran each of 512 more layouts twice, with the same five policies. In
        the second run I multiplied both axes of each ellipse by 1.6 and divided
        its frequency by 1.6. The peak lateral speed stayed at 2 m/s. The camera
        cut out for the same 1.6 s.
      </p>
      <table
        className={local.report + " " + local.paired}
        aria-label="Wider gate swings"
      >
        <caption>Finishes out of 2,560 starts per column</caption>
        <thead>
          <tr>
            <th>Controller</th>
            <th>1×</th>
            <th>1.6×</th>
            <th>
              Δ Finish<span className={local.sub}>points</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {swingControls.map(([id, name]) => {
            const d = effect[id];
            return (
              <tr
                key={id}
                className={id === "noanchor" ? local.split : undefined}
              >
                <th scope="row" className={local.labelCell}>
                  {name}
                </th>
                {panels.map((p) => (
                  <td key={p.scale}>{count(p.scores[id].finished)}</td>
                ))}
                <td>
                  {signed(d.finishDiff, 2)}
                  <span className={local.sub}>{interval(d.finishCI, 2)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        The last column gives the paired change in percentage points and its 95%
        interval. The wider swing also takes longer, so the change can come from
        both the new amplitude and the lower frequency.
      </p>
    </ArticleDisclosure>
  );
}

const confidence = results.revision.coverage.filter(
  (r) => r.target === "arrival" && r.group === "all",
);

export function Coverage() {
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="How often did a 90% error radius cover the gate?"
    >
      <p>
        I set aside 512 more layouts. At 2 s I took the next two gates on each
        flight still in progress. I replayed each history up to each sighting,
        stopped there and predicted the error 1.6 and 2 s later. That gave me{" "}
        {count(confidence[0].n)} prefixes per seed from{" "}
        {count(confidence[0].courses)} layouts. A gate I saw more often
        contributes more prefixes.
      </p>
      <table
        className={local.report + " " + local.paired}
        aria-label="Arrival error coverage"
      >
        <caption>Estimated 90th percentile at 2 m/s</caption>
        <thead>
          <tr>
            <th>Horizon</th>
            <th>
              Count<span className={local.sub}>coverage</span>
            </th>
            <th>
              GRU<span className={local.sub}>coverage</span>
            </th>
            <th>
              Δ Loss<span className={local.sub}>mm</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {confidence.map((r) => (
            <tr key={r.horizon}>
              <th scope="row">{r.horizon.toFixed(1)} s</th>
              {[r.table, r.model].map((v, i) => (
                <td key={i}>
                  {num(100 * v.coverage, 1)}%
                  <span className={local.sub}>
                    {num(100 * v.mean_radius, 1)} cm
                  </span>
                </td>
              ))}
              <td>
                {signed(1000 * r.change, 2)}
                <span className={local.sub}>
                  {interval(
                    r.changeCI.map((x) => 1000 * x),
                    2,
                  )}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Below each percentage is the mean predicted radius. A large radius can
        cover almost everything. I also report the change in pinball loss from
        replacing the count table with the GRU head. Negative values favor the
        GRU. I resampled whole courses and seeds for the 95% intervals.
      </p>
      <p>
        I scored both radii against the same time-shifted target. Here I used
        the 90th percentile alone. During flight the learned variant also puts
        some weight on the 97.5th percentile.
      </p>
    </ArticleDisclosure>
  );
}

const blackout = results.revision.blackout;
const longest = blackout.rows[blackout.rows.length - 1];

export function StressTest() {
  const ppoKey = blackout.backup.recoverppo as keyof typeof longest.scores;
  const motionKey = blackout.backup
    .recovermotion as keyof typeof longest.scores;
  const pairs = [
    ["PPO", ppoKey, "recoverppo"],
    ["BPTT", motionKey, "recovermotion"],
    ["Joint", "refined", "recover"],
  ] as const;
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="Do PPO and BPTT benefit from waiting too?"
    >
      <p>
        Each column starts with that actor’s own choice of planner. The second
        number adds the same recovery rule. I repeated the 1.6 and 2 s races and
        checked that the originals matched every row before extending the
        outage. Each cell gives finishes out of 2,560 starts.
      </p>
      <table
        className={local.report + " " + local.paired}
        aria-label="Finishes with and without recovery"
      >
        <caption>Finishes before and after recovery, 2 m/s</caption>
        <thead>
          <tr>
            <th>Gap</th>
            {pairs.map(([name]) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {blackout.rows.map((row) => (
            <tr key={row.gap} data-gap={row.gap}>
              <th scope="row">{row.gap.toFixed(1)} s</th>
              {pairs.map(([name, k, r]) => (
                <td key={name}>
                  {count(row.scores[k].finished)}
                  <span className={local.sub}>
                    → {count(row.scores[r].finished)}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <table
        className={local.report + " " + local.paired}
        aria-label="Changes at four seconds"
      >
        <caption>What waiting cost at 4 s</caption>
        <thead>
          <tr>
            <th>Actor</th>
            <th>
              Δ Finish<span className={local.sub}>points</span>
            </th>
            <th>
              Δ Time<span className={local.sub}>seconds</span>
            </th>
            <th>
              Both<span className={local.sub}>finish</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {pairs.map(([name, , r]) => {
            const v = longest.backup[r];
            return (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>
                  {signed(v.finishDiff, 2)}
                  <span className={local.sub}>{interval(v.finishCI, 2)}</span>
                </td>
                <td>
                  {signed(v.delta, 3)}
                  <span className={local.sub}>{interval(v.timeCI, 3)}</span>
                </td>
                <td>{count(v.both)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        I subtracted the original score from the one with recovery. Time
        compares the flights both finished. The 95% intervals use the same
        paired draws as Table I. I picked this rule on the joint actor using
        five development batches at four gap lengths. I transferred it to the
        other two actors without tuning.
      </p>
    </ArticleDisclosure>
  );
}

const distill = [
  ["PPO", "ppo", "imitateppo"],
  ["BPTT", "motion", "imitatemotion"],
  ["Joint", "flight", "imitate"],
] as const;

export function Distillation() {
  const hard = results.speeds[2];
  const trained = results.revision.students;
  return (
    <>
      <table
        className={local.report + " " + local.paired}
        aria-label="Planner distillation"
      >
        <caption>Number of finishes without online planning at 2 m/s</caption>
        <thead>
          <tr>
            <th>Actor</th>
            <th>Before</th>
            <th>Student</th>
            <th>
              Δ Finish<span className={local.sub}>points</span>
            </th>
            <th className={local.onlyLarge}>
              Δ Time<span className={local.sub}>seconds</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {distill.map(([name, base, key]) => {
            const x = trained.before[key];
            return (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{count(hard.scores[base].finished)}</td>
                <td>{count(hard.scores[key].finished)}</td>
                <td>
                  {signed(x.finishDiff, 2)}
                  <span className={local.sub}>{interval(x.finishCI, 2)}</span>
                </td>
                <td className={local.onlyLarge}>
                  {signed(x.delta, 3)}
                  <span className={local.sub}>{interval(x.timeCI, 3)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        I subtracted the original actor from its student. Each pair raced the
        same 2,560 starts through a 1.6 s blackout. Time includes only common
        finishes. Brackets give 95% intervals.
      </p>
    </>
  );
}

export function ActorSwap() {
  const { raw, swaps } = results.revision.actorTest;
  const choices = [
    ["motion", "BPTT"],
    ["critic", "Value only"],
    ["ppo", "PPO"],
    ["dreamer", "DreamerV3"],
    ["mpc", "MPC"],
    ["reliable", "MPC, slower"],
  ] as const;
  const cell = (value?: typeof raw.motion.gates) =>
    value ? (
      <>
        {signed(value.mean, 4)}
        <span className={local.sub}>{interval(value.ci, 4)}</span>
      </>
    ) : (
      "—"
    );
  return (
    <>
      <table
        className={local.report + " " + local.paired + " " + local.swap}
        aria-label="Effect of changing the actor"
      >
        <caption>
          Mean gates per start, joint minus each alternative at 2 m/s
        </caption>
        <thead>
          <tr>
            <th>Against</th>
            <th>Alone</th>
            <th>Fixed plan</th>
            <th className={local.onlyLarge}>Change</th>
          </tr>
        </thead>
        <tbody>
          {choices.map(([id, name]) => {
            const swap =
              id === "motion" || id === "ppo" || id === "critic"
                ? swaps[id]
                : null;
            return (
              <tr key={id} data-method={id}>
                <th scope="row" className={local.labelCell}>
                  {name}
                </th>
                <td>{cell(raw[id].gates)}</td>
                <td>{cell(swap?.paired.gates)}</td>
                <td className={local.onlyLarge}>
                  {cell(swap?.gateInteraction)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Positive means the joint actor cleared more gates. The brackets give
        paired 95% intervals on the same {count(results.revision.actorTest.n)}{" "}
        starts. For the fixed plan I swapped just the actor and kept all 16
        coefficients from the joint controller. DreamerV3 and MPC ran
        separately.
      </p>
      <p className={local.onlyLarge}>
        The last column subtracts the first difference from the second on each
        start. If both controllers finish, neither can score a ninth gate.
      </p>
    </>
  );
}

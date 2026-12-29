"use client";

import { useState } from "react";
import { ArticleDisclosure } from "./article-disclosure";
import { Equation } from "./article-equation";
import { Rows, Differences, DeadlineTable } from "./crazyflie-rerun";
import data from "./crazyflie-pulse.json";
import local from "./crazyflie.module.css";
import styles from "./smollertts.module.css";

const assets = "/assets/writings/crazyflie/";
const n = (x: number) => x.toLocaleString("en-US");
const ms = (x: number, d = 1) => x.toFixed(d).replace("-", "−");
const signed = (x: number, d = 1) =>
  (Number(x.toFixed(d)) > 0 ? "+" : "") + ms(x, d);
const ci = (x: number[], d = 1) =>
  "[" + x.map((q) => signed(q, d)).join(", ") + "]";
const keys = ["joint", "motion", "policy"] as const;
const names = ["Joint", "BPTT", "PPO"];
const report = {
  method: data.main,
  name: "Joint + pace (ours)",
  sectors: data.sectors,
};
const fit = data.compute.training;
const branchCounts = fit.byActor.joint.branches.train;
const diag = data.decisions.joint;
const item = data.sample;
const split = item.runs.stay.decision;
const plane = split.passed;
const late = data.visibility.joint;
const tag = (i: number) => {
  const p = data.panels[i];
  return (
    p.speed.toFixed(1) +
    " m/s, " +
    (p.gap ? p.gap.toFixed(1) + " s off" : "no blackout")
  );
};
function ReturnLoss() {
  return (
    <ArticleDisclosure className={styles.disclosure} summary="The pace reward">
      <p>
        I took a snapshot every eight decisions, with a different starting
        offset per block. For every drone still approaching one of the first six
        gates, I flipped a coin. Heads, I added 0.34 to the normalized forward
        command for two ticks. Tails, I subtracted 0.34. The controller still
        had to steer, and I reapplied the actuator checks. I let the same
        controller fly the next 14 ticks. I got the idea from{" "}
        <a href="#ref-rollout">rollout policy iteration</a>. Both branches
        started with exactly the same motors, gate tracks, memory and random
        state. Changing the flight changed what the camera saw.
      </p>
      <p>
        I converted forward position <var>x</var> to seconds at a reference
        speed of 4 m/s. I credited leftover time if the drone finished early, or
        some exit speed if it was still flying. I charged two seconds for a
        failure and more for flying close to a rim.
      </p>
      <div className={local.formula} id="eq-11">
        <Equation
          label="Return for the pace decision"
          latex={String.raw`\begin{aligned}R&=x/4+B-2F-C,\\ C&=3\sum_j w_jd_j^2.\end{aligned}`}
        />
        <span>(11)</span>
      </div>
      <p>
        Here <var>B</var> is the time left in the 1.6 s window on success, 0.03(
        <var>v</var>
        <sub>x</sub> − 4) while flying and zero on failure. <var>F</var> marks
        failure. I subtract my 10 cm body allowance from each crossing margin{" "}
        <var>m</var>
        <sub>j</sub> before scoring. The shortfall <var>d</var>
        <sub>j</sub> is 0.4 m minus this margin, clipped to 0–0.8 m. The weight{" "}
        <var>w</var>
        <sub>j</sub> fades from one to zero in the last 400 ms. That softens the
        effect of a gate falling just inside the window.
      </p>
      <div className={local.formula} id="eq-12">
        <Equation
          label="Regression on a paired return difference"
          latex={String.raw`\begin{aligned}\Delta_a&=R(a)-R(0),\\ L&=\mathrm{Huber}_{0.15}(Q_a-\Delta_a).\end{aligned}`}
        />
        <span>(12)</span>
      </div>
      <p>
        I used 80 inputs, including the nominal commands, predicted errors at
        both crossings and the amount of steering left. Two layers of 96 and 64
        SiLU units predict a change in return for each sign. Only the sign I
        tried enters the loss. I divide the loss by 0.05². The controller can
        keep its original request for a predicted gain of zero.
      </p>
      <p>
        For each actor and fit I collected 2,048 starts and used 512 separate
        ones to select a checkpoint. I ran 1,600 AdamW updates with batches of
        256, checking every 100 updates. Across the five joint fits, changing
        the command flipped the failure outcome in just {n(branchCounts.flips)}{" "}
        of {n(branchCounts.pairs)} training pairs. Most of the signal came from
        how far I got, when I finished, my exit speed and how close I came to
        the rim. I wouldn’t use this network to estimate the odds of a crash.
      </p>
    </ArticleDisclosure>
  );
}

function DecisionTest() {
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="Did the network choose the better command?"
    >
      <p>
        I used 1,024 other courses and one decision per flight, between 0.3 and
        4.5 s. I tried slowing down, holding the command and speeding up from
        the same state. I put each actor from Table IV on the same speed
        setting. I left the camera off for 1.6 s with the gates moving at up to
        2 m/s. I checked the unfiltered network against speeding up whenever
        both gates were known and the first one was fresh.
      </p>
      <table
        className={local.report + " " + local.follow}
        aria-label="Effect of one decision on short returns"
      >
        <thead>
          <tr>
            <th scope="col">Actor</th>
            <th scope="col">
              Eligible<span className={local.sub}>starts</span>
            </th>
            <th scope="col">
              Fixed +<span className={local.sub}>ms</span>
            </th>
            <th scope="col">
              Learned<span className={local.sub}>ms</span>
            </th>
            <th scope="col">
              Gain<span className={local.sub}>ms [95%]</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k, i) => {
            const t = data.decisions[k],
              q = t.value;
            return (
              <tr key={k}>
                <th scope="row">{names[i]}</th>
                <td>{n(t.n)}</td>
                <td>{signed(q.fixed.estimate)}</td>
                <td>{signed(q.head.estimate)}</td>
                <td>
                  {signed(q.gain.estimate)}
                  <span className={local.sub}>{ci(q.gain.ci)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Each column is in milliseconds of <a href="#eq-11">return</a>. Positive
        is better. These numbers include clearance and exit speed. Adding them
        up won’t give a lap time. I excluded flights that had ended or passed
        gate six. I resampled layouts within each decision time and fits
        independently, with all three actions paired.
      </p>
      <p>
        For the joint controller I could have sped up on {n(diag.allowed)} of{" "}
        {n(diag.n)} decisions. The head chose to speed up {n(diag.positive)}{" "}
        times and slow down {n(diag.negative)} times. Picking the best permitted
        action in hindsight would have earned another{" "}
        {ms(diag.value.headGap.estimate)} ms per decision. That comparison
        favors hindsight. Each action got just one continuation.
      </p>
      <p>
        I also checked both outputs against the measured return changes. Mean
        absolute error was {ms(diag.predicted.mae)} ms. Predicting the average
        effect for each sign gave {ms(diag.constant.mae)} ms. I got the
        direction right on {n(diag.predicted.correct)} of{" "}
        {n(diag.predicted.trials)} changes larger than 5 ms. I borrowed the idea
        of evaluating what a wrong decision costs from{" "}
        <a href="#ref-decisions">Lazaric et al.</a>
      </p>
      <p>
        In {n(late.stale)} cases I’d seen both gates but the last reading of the
        nearer one was over 0.2 s old. Removing that check changed the mean
        return by {signed(late.mean, 2)} ms across all {n(late.n)} eligible
        decisions (95% interval {ci(late.ci, 2)} ms). For this test I kept both
        commands even if I passed gate six in between. The short flights don’t
        tell me what repeated changes would do over a whole race.
      </p>
    </ArticleDisclosure>
  );
}

function Selection() {
  const params = data.compute.counts.joint;
  const timer = data.timing.pulse;
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="Controls, checkpoints and compute"
    >
      <p>
        I gave each of my three actors the same 1,280 validation courses. I
        tested the learned request alone, with a speed check, with a steering
        check and with both. The previous choice for each actor also ran
        unchanged.
      </p>
      <p>
        To accept extra speed I estimated how much earlier I’d reach each gate.
        I put those new offsets into <a href="#eq-10">(10)</a>, keeping the
        first four steering commands fixed. I allowed 92% of the remaining input
        and asked for a solution within 36 cm on each axis. For steering I could
        change the current request and try to recover from the next tick. I
        measured the two effects separately.
      </p>
      <p>
        I ranked settings by gates, then finishes on the 640 courses at 2 m/s
        with a 1.6 s outage. I broke ties on gates and finishes across all
        settings, then time. The selection applied to all five fits.
      </p>
      <table
        className={local.report + " " + local.follow}
        aria-label="Pace validation choices"
      >
        <thead>
          <tr>
            <th scope="col">Actor</th>
            <th scope="col">Speed check</th>
            <th scope="col">Steering check</th>
            <th scope="col">
              Finished<span className={local.sub}>of 3,200</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k, i) => (
            <tr key={k}>
              <th scope="row">{names[i]}</th>
              <td>{data.setup[k].room ? "Yes" : "No"}</td>
              <td>{data.setup[k].turn ? "Yes" : "No"}</td>
              <td>{n(data.selection[k].primary.finish)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {keys.some((k) => data.selection[k].retained)
          ? "The previous choice ranked ahead of the learned one on validation for " +
            keys
              .filter((k) => data.selection[k].retained)
              .map((k) => names[keys.indexOf(k)])
              .join(" and ") +
            "."
          : "Each learned nominee ranked ahead of its earlier controller on validation."}{" "}
        I kept all six in Table V.
      </p>
      <p>
        The joint controller has {n(params.full)} parameters, including{" "}
        {n(params.pace)} in the pace network. I reused the earlier checkpoints.
        Collecting the branches and training the 15 new networks took{" "}
        {(fit.seconds / 3600).toFixed(2)} CPU worker hours. Selecting settings
        took {(data.compute.selection.workerSeconds / 3600).toFixed(2)} and the
        races took {(data.compute.races.elapsed / 3600).toFixed(2)} more. Two
        workers running for an hour count as two hours. I repeated 1,408
        validation starts and 16,384 test starts after interruptions. The test
        rows matched byte for byte. I counted each start once. The discarded
        work adds at least 0.47 worker hours.
      </p>
      <p>
        On one laptop CPU core the median command took {ms(timer.ms[0])} ms. The
        99th percentile was {ms(timer.ms[2])} ms. {timer.over} of {timer.n}{" "}
        calls took at least 100 ms. I started with circle fits and excluded the
        renderer, detector, physics of the scored flight and radio.
      </p>
    </ArticleDisclosure>
  );
}

function BeforeAfter() {
  const studies = [
    data.transitions.pulse,
    data.transitions.motion,
    data.transitions.policy,
  ];
  return (
    <ArticleDisclosure
      className={styles.disclosure}
      summary="What changed for each actor?"
    >
      <p>
        At 2 m/s with the 1.6 s outage I flew the three choices from Table IV
        over exactly the same courses and fits as the three new controllers.
        Negative time means the new one was quicker. Gains and losses count
        starts only one of the two finished.
      </p>
      <table
        className={local.report + " " + local.follow}
        aria-label="Paired times before and after pace training"
      >
        <thead>
          <tr>
            <th scope="col">Actor</th>
            <th scope="col">
              Both<span className={local.sub}>finished</span>
            </th>
            <th scope="col">Gain / loss</th>
            <th scope="col">
              Median<span className={local.sub}>ms</span>
            </th>
            <th scope="col">
              Mean<span className={local.sub}>ms [95%]</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {studies.map((q, i) => (
            <tr key={names[i]}>
              <th scope="row">{names[i]}</th>
              <td>{n(q.both)}</td>
              <td>
                {q.won} / {q.lost}
              </td>
              <td>{signed(q.median, 0)}</td>
              <td>
                {signed(q.mean, 0)}
                <span className={local.sub}>{ci(q.ci, 0)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The joint controller was quicker on {n(studies[0].quicker)} common
        finishes and slower on {n(studies[0].slower)}. The 5 ms clock gave{" "}
        {n(studies[0].equal)} ties. Its five mean changes were{" "}
        {studies[0].means.map((t) => signed(t, 0)).join(", ")} ms. These
        comparisons include any change of settings between tables.
      </p>
    </ArticleDisclosure>
  );
}

export function PaceMethod() {
  return (
    <>
      <h4 id="pace">What if I sped up here?</h4>
      <p>
        I saved the flight just before sending a command. I flew the next 1.6
        seconds twice, once with the original command and once with a little
        more or less forward tilt. I trained a small network to predict the
        difference in return.
      </p>
      <p>
        Every 0.3 s I can make either change or leave the command alone. I only
        change it if the predicted gain exceeds 5 ms. To speed up I need a
        sighting of both gates and a reading of the first within 0.2 s. I turn
        this correction off once I’ve cleared gate six.
      </p>
      <p>
        In one training flight, the drone missed gate {plane + 1} by{" "}
        {ms(-100 * item.runs.stay.crossings[plane][4])} cm. I went back to{" "}
        {(item.tick / 10).toFixed(1)} s, gave it more forward input for 0.2 s
        and it cleared the same ring by{" "}
        {ms(100 * item.runs.change.crossings[plane][4])} cm. It got there{" "}
        {ms(
          1000 *
            (item.runs.stay.crossings[plane][0] -
              item.runs.change.crossings[plane][0]),
          0,
        )}{" "}
        ms earlier.
      </p>
      <p>
        The pace network wanted the same change (Figure 1C). My rule would have
        blocked it because the last sighting was {ms(split.age[0])} s old. I
        checked what happened when I dropped that rule.
      </p>
      <p>
        On {n(late.n)} decisions from a separate set of flights, removing the
        age check changed {n(late.different)} commands. The short return rose by
        more than 5 ms in {n(late.better)} cases and fell by more than 5 ms in{" "}
        {n(late.worse)}.{" "}
        {late.saved + late.lost === 0
          ? "None of those changes affected whether the drone failed in the next 1.6 s."
          : "Over the next 1.6 s I saw " +
            n(late.saved) +
            " recoveries and " +
            n(late.lost) +
            " new failures."}{" "}
        I kept the check for the full races.
      </p>
      <ReturnLoss />
      <DecisionTest />
      <Selection />
    </>
  );
}

export function PaceRaces() {
  const [i, select] = useState(0);
  const p = data.panels[i];
  const primary = p.rows.filter((x) => data.visible.includes(x.id));
  const extra = p.rows.filter((x) => !data.visible.includes(x.id));
  const current = p.rows.find((x) => x.id === data.main)!;
  const rank = p.lead;
  const leaders = (ids: string[], idx: number) =>
    ids
      .map((k) => data.panels[idx].rows.find((v) => v.id === k)!.name)
      .join(", ");
  return (
    <>
      <div id="table-5" className={local.score}>
        <div className={local.heading}>
          <span>
            <strong>Table V.</strong> Joint + pace (ours)
          </span>
          <select
            aria-label="Pace race conditions"
            className={local.condition}
            value={i}
            onChange={(e) => select(Number(e.target.value))}
          >
            {data.panels.map((q, j) => (
              <option key={j} value={j}>
                {tag(j)}
              </option>
            ))}
          </select>
        </div>
        <div aria-live="polite">
          <Rows title={"Pace races at " + tag(i)} runs={primary} top />
        </div>
        <p className={styles.note}>
          † marks each actor’s selected pace network. IV refers to the
          controllers in Table IV. Each row uses the same {n(data.layouts)}{" "}
          courses and five fits. I rank by gates, then finishes, then time. Bold
          marks the best in each column before rounding. Gates are mean ± SD
          across fits. Speed and time use finishers. T<sub>90</sub> is the time
          by which 90% of all starts finished. A dash means they never did.{" "}
          <a
            download
            href="https://github.com/Ehdunhackme/Crazyflie-Racing/raw/refs/heads/main/results/pulse-results.csv"
          >
            Table V (CSV)
          </a>
          .
        </p>
        <BeforeAfter />
        <ArticleDisclosure
          className={styles.disclosure}
          summary="Paired differences and split times"
        >
          <p>
            I subtracted each rival from Joint + pace on common finishes. For
            95% intervals I resampled the five fits and {n(data.layouts)}{" "}
            courses independently 5,000 times. The pairing stays intact in every
            draw.
          </p>
          <Differences key={i} rows={p.rows} primary={!i} report={report} />
        </ArticleDisclosure>
        {extra.length > 0 && (
          <ArticleDisclosure
            className={styles.disclosure}
            summary="All controls on the main course settings"
          >
            <Rows
              title="Earlier choices and pace interventions"
              runs={extra}
              top={false}
            />
            <p>
              II and III refer to earlier tables. I tested all four combinations
              of the two checks on the same joint network. I also forced the
              positive request when allowed, suppressed negative requests or
              turned the head off. “Same checks” puts the other actors and their
              own pace networks under the joint controller’s checks. I scored
              identical controls once.
            </p>
          </ArticleDisclosure>
        )}
        <ArticleDisclosure
          className={styles.disclosure}
          summary="What if I leave one course out?"
        >
          <p>
            At {tag(i)}, the five joint fits finished{" "}
            {current.perSeed.map(n).join(", ")} of {n(data.layouts)} courses
            each. Across all starts I had {n(current.missed)} gate misses,{" "}
            {n(current.bounds)} stops at a state limit and {n(current.timeout)}{" "}
            timeouts.
          </p>
          <p>
            On {n(current.byCourse.anyFailure)} courses at least one fit failed.
            Counting each course once, the one-sided 95% upper limit on that
            failure rate is {ms(100 * current.byCourse.upper95, 2)}%. That
            assumes independent course draws and holds the five fits fixed. The
            CSV gives the same check for each controller.
          </p>
          <p data-pace-rank="">
            Of the twelve controllers in all six tests,{" "}
            {leaders(rank.leaders, i)} came first here. Joint + pace ranked{" "}
            {rank.rank} of 12. It held or shared first in {n(rank.layoutLeads)}{" "}
            of {n(data.layouts)} comparisons after leaving out one course and{" "}
            {rank.fitLeads} of five after leaving out one fit.
          </p>
          <p>
            The subsets overlap. I use this to check sensitivity to individual
            cases. Including all the extra controls on the main task, the top
            row was {leaders(data.firstGroup, 0)}.
          </p>
        </ArticleDisclosure>
        <DeadlineTable
          later
          report={{ ...report, deadline: data.deadline, primary: data.visible }}
        />
      </div>
    </>
  );
}

// Only controllers with a complete, measured time series on the main test.
// Draw cumulative counts as steps. Interpolating between 50 ms bins
// would invent finish times that the exported curves cannot resolve.
const series = [
  ["pulse", "Joint + pace (ours)", "var(--chart-own)", ""],
  ["old", "Previous", "var(--mint)", "7 3"],
  ["motion", "BPTT + pace", "var(--chart-small)", "4 3"],
  ["policy", "PPO + pace", "var(--chart-medium)", "1 4"],
  ["dreamer", "DreamerV3", "var(--chart-large)", "9 3 2 3"],
  ["mpc", "MPC", "var(--secondary)", "4 2 1 2"],
] as const;
const sampleTime = data.curve.tickSeconds;
const firstBin = Math.round(5 / sampleTime),
  lastBin = Math.round(10 / sampleTime);
const across = (i: number) => (i - firstBin) / (lastBin - firstBin);
const pilots = series.map(([id, label, color, pattern]) => {
  const curve = data.curve.lines.find((x) => x.id === id)!;
  const path = curve.by
    .slice(firstBin, lastBin + 1)
    .map((value, i) => {
      const y = (250 * (1 - value / curve.n)).toFixed(2);
      return i
        ? "H" + (600 * across(firstBin + i)).toFixed(2) + "V" + y
        : "M0 " + y;
    })
    .join("");
  return { id, label, color, pattern, path, curve };
});

export function PaceFigure() {
  const [bin, setBin] = useState(Math.round(8 / sampleTime));
  const deadline = (bin * sampleTime).toFixed(2);
  const frac = 100 * across(bin) + "%";
  const count = pilots[0].curve.n;
  return (
    <figure id="fig-6" className={local.figure}>
      <div className={styles.benchmark + " " + local.clockPlot}>
        <div className={local.axisTitle}>
          <div>
            Finishes by <output>{deadline} s</output>
          </div>{" "}
          <span>{n(count)} starts per model</span>
        </div>
        <div className={local.finishKey} aria-live="polite" aria-atomic="true">
          {pilots.map((p) => (
            <div key={p.id} data-completed={p.id}>
              <i style={{ background: p.color }} />
              <span>{p.label}</span>
              <strong>{n(p.curve.by[bin])}</strong>
            </div>
          ))}
        </div>
        <div className={local.plotArea}>
          {[0, 25, 50, 75, 100].map((level) => (
            <div
              key={level}
              className={local.yTick}
              style={{ bottom: level + "%" }}
            >
              <span data-axis="y">{level}%</span>
            </div>
          ))}
          {[5, 6, 7, 8, 9, 10].map((t) => (
            <span
              className={local.xTick}
              data-axis="x"
              key={t}
              style={{ left: 20 * (t - 5) + "%" }}
            >
              {t}
            </span>
          ))}
          <svg
            viewBox="0 0 600 250"
            preserveAspectRatio="none"
            role="img"
            aria-label="Cumulative share of starts finished from five to ten seconds"
          >
            <desc>
              Move the time slider to read the recorded number of finishes at
              each deadline.
            </desc>
            {[...pilots].reverse().map((p) => (
              <path
                key={p.id}
                d={p.path}
                stroke={p.color}
                data-timing={p.id}
                strokeWidth={p.id === data.main ? 2.8 : 1.6}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={p.pattern || undefined}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <span className={local.tracker} style={{ left: frac }} />
          {[...pilots].reverse().map((p) => (
            <i
              key={p.id}
              className={local.dot}
              style={{
                left: frac,
                bottom: (100 * p.curve.by[bin]) / p.curve.n + "%",
                background: p.color,
              }}
            />
          ))}
          <input
            type="range"
            aria-label="Finish deadline"
            min={firstBin}
            max={lastBin}
            step={1}
            value={bin}
            aria-valuetext={deadline + " seconds"}
            onChange={(e) => setBin(Number(e.currentTarget.value))}
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse" || e.buttons !== 0) return;
              const box =
                e.currentTarget.parentElement!.getBoundingClientRect();
              const u = Math.max(
                0,
                Math.min(1, (e.clientX - box.left) / box.width),
              );
              setBin(firstBin + Math.round((lastBin - firstBin) * u));
            }}
          />
        </div>
        <div className={local.xLabel}>Elapsed time (s)</div>
      </div>
      <figcaption>
        <strong>Figure 6.</strong> Finish rate by deadline across {n(count)}{" "}
        starts per controller with a 1.6 s blackout.
      </figcaption>
    </figure>
  );
}

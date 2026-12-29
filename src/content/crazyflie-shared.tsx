"use client";

import { useState } from "react";
import { ArticleDisclosure } from "./article-disclosure";
import { Equation } from "./article-equation";
import { Rows, Differences, DeadlineTable } from "./crazyflie-rerun";
import data from "./crazyflie-shared.json";
import styles from "./smollertts.module.css";
import local from "./crazyflie.module.css";

const count = (x: number) => x.toLocaleString("en-US");
const signed = (x: number, d = 1) =>
  Number(x.toFixed(d)).toFixed(d).replace("-", "−");
const cm = (m: number) => signed(100 * m);
const ms = (s: number) => signed(1000 * s, 0);
const f = data.forecast;
const focus = f.find(
  (q) => q.slot === 2 && q.speed === 2 && q.byCount === "all",
)!;
const label = ["original", "isolated", "masked", "shared"] as const;
const labels = ["GRU", "Isolated", "Masked", "Shared"];
const archive =
  "https://github.com/Ehdunhackme/Crazyflie-Racing/releases/download/v1.0.0/crossgate.zip";
const profile = data.setup.joint;
const names: Record<string, string> = {
  normal: "No extra push",
  fixed: "Fixed",
  mild: "Limited, 52%",
  reserve: "Limited",
};
const order = (k: number) => {
  const row = data.panels[k];
  return (
    row.speed.toFixed(1) +
    " m/s, " +
    (row.gap ? row.gap.toFixed(1) + " s off" : "no blackout")
  );
};
const report = { method: data.main, name: "Paired RL", sectors: data.sectors };
const queries = [
  { speed: 2, title: "Shared speed" },
  { speed: 0, title: "Independent motion" },
];
function BySightings() {
  const [visible, set] = useState(0);
  const [horizon, choose] = useState(
    focus.periods.findIndex((c) => c.seconds === 2 && c.metric === "xyz"),
  );
  const rows = f
    .filter((r) => r.speed === queries[visible].speed)
    .map((q) => ({ ...q, ...q.periods[horizon] }));
  const names: Record<string, string> = {
    all: "All",
    few: "1–5",
    middle: "6–12",
    many: "13+",
  };
  const category = rows.find((r) => r.slot === 2 && r.byCount === "all")!;
  return (
    <>
      <div className={local.heading}>
        <select
          className={local.condition}
          aria-label="Forecast error and time ahead"
          value={horizon}
          onChange={(e) => choose(Number(e.target.value))}
        >
          {focus.periods.map(({ seconds, metric }, i) => (
            <option key={i} value={i}>
              {metric === "xyz" ? "3D" : "Gate plane"} · {seconds.toFixed(1)} s
            </option>
          ))}
        </select>
        <select
          className={local.condition}
          aria-label="Gate motion for forecast errors"
          value={visible}
          onChange={(e) => set(Number(e.target.value))}
        >
          {queries.map(({ title }, i) => (
            <option key={title} value={i}>
              {title}
            </option>
          ))}
        </select>
      </div>
      <table
        className={local.report + " " + local.follow}
        aria-label="Mean errors by sighting count"
      >
        <caption className={styles.note}>
          Mean {category.metric === "xyz" ? "3D position" : "gate-plane"} error{" "}
          {category.seconds === 0
            ? "at the last command"
            : category.seconds.toFixed(1) + " s ahead"}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              Gate<span className={local.sub}>sightings</span>
            </th>
            {labels.map((t) => (
              <th scope="col" key={t}>
                {t}
                <span className={local.sub}>cm</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const min = Math.min(...label.map((k) => r.values[k].mean));
            return (
              <tr key={r.slot + r.byCount}>
                <th scope="row" className={local.labelCell}>
                  {r.slot === 1 ? "First" : "Second"} · {names[r.byCount]}
                  <span className={local.sub}>
                    {count(r.n)} {r.n === 1 ? "case" : "cases"}
                  </span>
                </th>
                {label.map((k) => (
                  <td key={k}>
                    <span
                      className={
                        r.courses > 2 && min === r.values[k].mean
                          ? local.win
                          : undefined
                      }
                    >
                      {cm(r.values[k].mean)}
                    </span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {category.metric === "arrival" && (
        <p>
          I used a reference speed of 3.8 m/s to convert a range error into an
          arrival time error. If the ring looked 38 cm farther away, I compared
          the sideways and vertical forecast to the true center 100 ms earlier.
          This is an estimate of the aiming error.
        </p>
      )}
      <p>
        I stopped at the last command before the blackout. I replayed the same
        masks through each predictor and scored both upcoming gates even if the
        drone later crashed. “All” covers tracks with at least one detection.
        For the second gate that left {count(category.n)} estimates from{" "}
        {count(category.courses)} courses. The next rows split those estimates
        by sighting count. Only{" "}
        {rows.find((x) => x.byCount === "few")!.courses === 1
          ? "one course had"
          : "two courses had"}{" "}
        five sightings or fewer. I’ve left those measurements in the table
        without ranking them.
      </p>
      <p>
        For that gate, sharing changed the mean by{" "}
        {cm(category.paired.original.mean)} cm against the GRU. The paired 95%
        interval was [{category.paired.original.ci.map(cm).join(", ")}] cm.
        Against the isolated retrain it was {cm(category.paired.isolated.mean)}{" "}
        cm [{category.paired.isolated.ci.map(cm).join(", ")}]. A negative change
        means a smaller error.
      </p>
      <p>
        I also ran the simulator’s independent motion setting. The gate
        amplitudes and frequencies can vary separately. This changes the
        distribution of peak speeds too, so comparing the two settings can’t
        isolate the effect of a shared speed.
      </p>
    </>
  );
}

export function SharedObserver() {
  return (
    <>
      <h4 id="other-gates">Can gate one tell me anything about gate seven?</h4>
      <p>
        I gave every gate on a course the same peak sideways speed. Each one
        draws its own phase and amplitude. The drone never sees that speed, but
        (1) gives me a way to estimate it. If <var>y</var> is the sideways
        offset from the middle of a swing, then
      </p>
      <div className={local.formula} id="eq-7">
        <Equation
          label="Peak sideways speed under the harmonic gate model"
          latex={String.raw`V_{\max}^2=\dot y^{\,2}+\omega^2 y^2.`}
        />
        <span>(7)</span>
      </div>
      <p>
        The two terms trade places during a swing. Their sum stays the same. I
        kept the GRU for each gate and trained a small network to use the speed
        estimates from the other tracks. This added{" "}
        {count(data.compute.counts.readout)} weights. I left the actor alone.
      </p>
      <p>
        How much did that buy me? On 640 new courses at 2 m/s, I made a
        two-second forecast of the <em>second</em> gate ahead. The mean 3D error
        fell from {cm(focus.values.original.mean)} to{" "}
        {cm(focus.values.shared.mean)} cm. That’s{" "}
        {(
          1000 *
          (focus.values.original.mean - focus.values.shared.mean)
        ).toFixed(1)}{" "}
        mm. Training the same decoder on each gate in isolation gave{" "}
        {cm(focus.values.isolated.mean)} cm.
      </p>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="How often do the other gates help?"
      >
        <p>
          I had {count(focus.n)} forecasts. One of the 3,200 flights ended
          before the query. The paired 95% interval for the reduction was 0.8 to
          2.7 mm. Errors over 59.5 cm went from five to four. That’s too few to
          tell if sharing helps in the worst cases.
        </p>
        <p>
          I kept tracks with five detections or more as sources of context. I
          weighted their speed estimates using the sighting count and a learned
          confidence. I gave the decoder the weighted mean, disagreement and the
          target’s own hidden state. It corrects the oscillator in (1) at each
          sighting. It never updates the other gate’s GRU.
        </p>
        <p>
          The same prefix can contain observations of multiple gates. I only
          used data up to the detection time of the target. The isolated version
          saw zeros for all other tracks during training and testing. For the
          masked version I kept the shared weights and cleared the other tracks
          at every test step. I randomly hid the context on 20% of examples when
          fitting the shared decoder.
        </p>
        <BySightings />
      </ArticleDisclosure>
    </>
  );
}

export function SharedRaces() {
  const [ix, setIndex] = useState(0);
  const grid = data.panels[ix];
  const mainRows = grid.rows.filter((r) => data.visible.includes(r.id));
  const lead = grid.lead;
  const leaders = lead.leaders
    .map((id) => grid.rows.find((r) => r.id === id)!.name)
    .join(", ");
  const controls = grid.rows.filter((r) => !data.visible.includes(r.id));
  const h = data.compute;
  const pilot = data.timing.shared;
  const variants = [
    ["Paired RL", profile],
    ["BPTT update", data.setup.motion],
    ["PPO update", data.setup.policy],
  ] as const;
  return (
    <>
      <h4 id="final-turn">How much faster can I take the last turn?</h4>
      <p>
        At gate six I still need enough room to turn for gate seven. At gate
        eight I can cross at full speed. As soon as I could predict a crossing
        at the finish I added a term to (3) for the time I’d save there.
      </p>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="Differentiating the crossing time"
      >
        <p>
          Write the finish plane as <var>x</var> = <var>X</var>. I have a
          predicted crossing at <var>t</var> and a sequence of commands{" "}
          <var>u</var>. The derivative follows by differentiating the plane
          constraint while allowing the crossing time to change.
        </p>
        <div className={local.formula} id="eq-8">
          <Equation
            label="Derivative of the finish time with respect to the commands"
            latex={String.raw`\frac{\mathrm d t}{\mathrm d u}=-\frac{\partial x(t,u)/\partial u}{\dot x(t,u)}.`}
          />
          <span>(8)</span>
        </div>
        <p>
          I backpropagated through the nominal dynamics for the four transverse
          errors and the time in (8). I kept the predicted crossing intervals
          fixed for this derivative, then simulated the candidate again. To use
          its first command, I had to see an earlier finish, every remaining
          crossing, a predicted miss distance below 25 cm and room for the error
          estimate. These checks use the model. They can still let through a bad
          command.
        </p>
        <p>
          The second rollout can change the crossing interval. I also reject
          adjustments when the original predicted forward travel in the crossing
          step is 15 cm or less. A near-zero denominator makes (8) unreliable.
        </p>
        <p>
          I tried two weights on the finish time and three more settings that
          also push earlier, when the preview contains two gates. “Fixed” adds a
          forward incentive, still subject to braking. “Limited” scales it down
          when I can’t find enough common steering authority to correct the next
          two turns. I used the same five options for each actor.
        </p>
        <table
          className={local.report}
          aria-label="Validation settings for the shared controllers"
        >
          <thead>
            <tr>
              <th>Actor</th>
              <th>Early push</th>
              <th>Time weight</th>
            </tr>
          </thead>
          <tbody>
            {variants.map(([label, p]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{names[p.pace]}</td>
                <td>{p.weight}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          I chose one setting per actor on 1,024 more courses. I prioritized
          gates and finishes on the main condition, then across all conditions,
          before breaking ties by time.
        </p>
      </ArticleDisclosure>
      <p>
        I gave all three policy updates the new gate model and the same 1.7 s
        preview. I reran the three winners from validation in Table II, both MPC
        settings and the original actors, including DreamerV3, on the same 2,048
        fresh layouts. Each controller flew all six conditions on my laptop.
      </p>
      <div id="table-3" className={local.score}>
        <div className={local.heading}>
          <span>
            <strong>Table III.</strong> Shared gate model
          </span>
          <select
            className={local.condition}
            aria-label="Shared gate test conditions"
            value={ix}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {data.panels.map((v, i) => (
              <option key={i} value={i}>
                {order(i)}
              </option>
            ))}
          </select>
        </div>
        <div aria-live="polite">
          <Rows
            runs={mainRows}
            title={"Shared gate test at " + order(ix)}
            top
          />
        </div>
        <p className={styles.note}>
          † marks the three controllers using the new decoder. “Prior” uses the
          choice from Table II. Plain PPO, BPTT, Original joint and DreamerV3
          use the original residual actions. Each row covers 10,240 starts.
          Gates are mean ± SD across five fits. Mean time and forward speed use
          finishers. T<sub>90</sub> counts a failure as infinite time. I sorted
          by gates, finishes, then mean time. Bold marks the best displayed
          value before rounding.{" "}
          <a
            download
            href="https://github.com/Ehdunhackme/Crazyflie-Racing/raw/refs/heads/main/results/shared-results.csv"
          >
            Download Table III (CSV)
          </a>
          .
        </p>
        <ArticleDisclosure
          className={styles.disclosure}
          summary="Compare on the same finishes"
        >
          <p>
            I subtracted each rival’s time from Paired RL’s on the courses both
            finished with the same seed. Negative time differences favor Paired
            RL. Brackets show 95% intervals from 5,000 paired resamples of
            courses and fits.
          </p>
          <Differences
            key={ix}
            primary={ix === 0}
            rows={grid.rows}
            report={report}
          />
        </ArticleDisclosure>
        <ArticleDisclosure
          className={styles.disclosure}
          summary="Does one course change the result?"
        >
          <div aria-live="polite" data-deletion-check>
            <p>
              I ranked the same {lead.field.length} controllers in all six
              conditions, leaving the component tests out. At {order(ix)} the{" "}
              {lead.leaders.length === 1 ? "leader was" : "leaders were"}{" "}
              {leaders}. Paired RL ranked {lead.rank} of {lead.field.length}.{" "}
              {lead.gates === 1
                ? "One controller cleared the most gates."
                : lead.gates + " controllers tied on gates."}
            </p>
            <p>
              I dropped one layout at a time, including all five flights for
              every controller. The set of leaders changed {count(lead.changes)}{" "}
              times. Paired RL placed first in {count(lead.layoutLeads)} of the
              2,048 rankings
              {lead.layoutTies
                ? ", including " + count(lead.layoutTies) + " ties"
                : ""}
              . When I left out one fit at a time it placed first in{" "}
              {lead.fitLeads} of five
              {lead.fitTies ? ", including " + lead.fitTies + " ties" : ""}.
            </p>
            <p>
              I counted exact ties before rounding. These are the same flights
              with rows removed. I used this to see how much a{" "}
              <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7841186/">
                ranking
              </a>{" "}
              depended on a single draw.
            </p>
          </div>
        </ArticleDisclosure>
        {controls.length > 0 && (
          <ArticleDisclosure
            className={styles.disclosure}
            summary="Change one component at a time"
          >
            <Rows
              title={"Shared model controls at " + order(ix)}
              runs={controls}
              top={false}
            />
            <p>
              For the actor swaps I used the pace I’d picked for Paired RL. When
              a swap was identical to one of the three rows above I counted it
              only once. For the decoder swaps I held the actor and both speed
              incentives fixed. The base preview uses the original gate decoder
              and neither extra incentive.
            </p>
          </ArticleDisclosure>
        )}
      </div>
      <DeadlineTable
        later
        report={{ ...report, deadline: data.deadline, primary: data.visible }}
      />
      <ArticleDisclosure
        className={styles.disclosure}
        summary="Model size and extra compute"
      >
        <p>
          My Table III controller has {count(h.counts.full)} parameters, with{" "}
          {count(h.counts.observerWithReadout)} in the gate model. I used one
          fitted controller per flight. I kept the weights from Table II and
          trained two decoders per seed on {count(h.training.train)} prefixes. I
          picked the lowest loss on {count(h.training.valid)} validation
          prefixes over {count(h.training.steps)} updates per fit.
        </p>
        <p>
          On my i5-12500H, preparing the data and fitting all ten decoders took{" "}
          {(h.training.fitAndPrepare / 60).toFixed(1)} worker minutes. The
          five-setting search used {count(h.selection.starts)} flights. Scoring
          all {count(data.starts)} test starts took{" "}
          {(h.races.cpuSeconds / 3600).toFixed(2)} CPU hours. I used the same
          MuJoCo build and Python environment for the entire table. DreamerV3
          ran with the upstream JAX policy on CPU.
        </p>
        <p>
          I timed one stream of detector outputs over six repeats. Including the
          GRU, planning and drift calculation, a decision took{" "}
          {pilot.ms[0].toFixed(1)} ms at the median and {pilot.ms[2].toFixed(1)}{" "}
          ms at the 99th percentile. {count(pilot.over)} of {count(pilot.n)}{" "}
          reached 100 ms. This leaves out the image processing, simulator and
          radio. I included the{" "}
          <a href={archive} download>
            timing log and flight records
          </a>
          .
        </p>
      </ArticleDisclosure>
    </>
  );
}

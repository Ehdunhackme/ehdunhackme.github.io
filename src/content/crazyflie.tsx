import Image from "next/image";
import { ArticleContents } from "@/components/article-contents";
import { ResourceLink } from "@/components/resource-link";
import { ArticleDisclosure } from "./article-disclosure";
import { Equation } from "./article-equation";
import { RacingFigure, Flight, AblationFigure } from "./crazyflie-interactive";
import { ExperimentNotes } from "./crazyflie-tables";
import { SignalFigure } from "./crazyflie-update";
import { ResultFigure } from "./crazyflie-refit";
import { PaceFigure } from "./crazyflie-pace";
import { StepFigure } from "./crazyflie-step";
import results from "./crazyflie-results.json";
import data from "./crazyflie-examples.json";
import finalStudy from "./crazyflie-pulse.json";
import confirmation from "./crazyflie-confirmation.json";
import refitStudy from "./crazyflie-refit.json";
import styles from "./smollertts.module.css";
import local from "./crazyflie.module.css";

export const title =
  "Teaching a Crazyflie drone to race with reinforcement learning";
export const description =
  "How a simulated Crazyflie predicts where moving gates will be at crossing time and learns when to accelerate. Evaluated on 2,048 unseen courses in MuJoCo.";
const repo = "https://github.com/Ehdunhackme/Crazyflie-Racing";
const assets = "/assets/writings/crazyflie";
const count = (n: number) => n.toLocaleString("en-US");
const pct = (n: number) => n.toFixed(2) + "%";
const scores = results.speeds[2].scores;
const error = data.pred["2.0"];
const sight = data.crossings;

function Formula({
  num,
  label,
  tex,
}: {
  num: number;
  label: string;
  tex: string;
}) {
  return (
    <div className={local.formula} id={"eq-" + num}>
      <Equation label={label} latex={tex} />
      <span>({num})</span>
    </div>
  );
}

function Architecture() {
  return (
    <>
      <h2 id="simulation">The racing task</h2>
      <p>
        The drone has to clear the gates in sequence as quickly as possible.
        Each gate follows an elliptical path. I built the courses in MuJoCo and
        varied the layout, gate sizes, wind and starting position.
      </p>
      <p>
        The inset in the video shows the drone’s 112 × 84 camera image. The
        controller receives ten frames per second, along with the drone’s
        position and motion from the simulator. It identifies each ring by
        colour and estimates its position from the image.
      </p>
      <h2 id="prediction">Predicting the crossing point</h2>
      <p>
        If the drone brakes before a turn, it reaches the gate later. In that
        extra time the gate can reverse direction. To work out where to aim, the
        controller needs to predict both the gate’s motion and the drone’s
        arrival time.
      </p>
      <p>
        I adapted the world model from <a href="#ref-diff">DiffDreamer</a> to
        make these two predictions together. A recurrent network estimates how
        the gates move. A flight model predicts how the drone responds to a
        sequence of commands.
      </p>
      <figure id="fig-1" className={local.flightDiagram}>
        <div>
          <a
            href={assets + "/architecture.svg?v=horizontal"}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open the full-size flight and training diagram"
          >
            <Image
              unoptimized
              src={assets + "/architecture.svg?v=horizontal"}
              width={840}
              height={502}
              alt="Camera frames feed the gate model. Drone state feeds the flight model. The actor proposes a command, the planner corrects it and the pace network adjusts forward tilt before control limits. Flight gradients and paired simulations train the actor. A separate return comparison trains the pace network."
            />
          </a>
        </div>
        <figcaption>
          <strong>Figure 1.</strong> The controller plans 1.7 seconds ahead and
          sends one command every 100 ms.
        </figcaption>
      </figure>
    </>
  );
}

function Forecasts() {
  const test = error[20];
  return (
    <>
      <h3>Where will the gate be?</h3>
      <p>
        At the rightmost point of its swing, a gate has zero sideways velocity.
        A constant-velocity forecast would keep it there, even as the gate
        starts moving left.
      </p>
      <p>
        I fitted a circle to each visible ring and passed the measurements to a
        gated recurrent unit (GRU). It uses the sequence of observations to
        estimate the centre, frequency and phase of the swing.
      </p>
      <p>
        As a baseline, I fitted 49 possible swing frequencies and selected the
        closest match to the observations. On the {test.courses} of 512 flights
        where I could evaluate both upcoming gates, the GRU reduced the mean
        error two seconds ahead from {(100 * test.mean[4]).toFixed(1)} cm to{" "}
        <strong>{(100 * test.mean[2]).toFixed(1)} cm</strong>.
      </p>
      <RacingFigure />
      <h3>When will the drone get there?</h3>
      <p>
        The steering network, or <strong>actor</strong>, proposes a sequence of
        commands. The flight model simulates the resulting trajectory over 17
        steps of 100 ms each. The point where that trajectory crosses the plane
        of a gate gives the predicted arrival time.
      </p>
      <p>
        A tight turn can leave the drone perfectly aligned with one gate and too
        far across the course to reach the next. The planner adjusts the
        commands to bring the drone closer to the centres of both gates at their
        respective crossing times. The drone executes the first 100 ms of the
        plan, then replans.
      </p>
      <p>
        On the 512 courses in Figure 2, the actor alone cleared{" "}
        {scores.flight.gates.toFixed(2)} of eight gates on average at a peak
        gate speed of 2 m/s. With the planner, it cleared all eight on every
        course.
      </p>
      <h3>Testing the forecast without camera updates</h3>
      <p>
        To isolate the effect of prediction, I disabled the camera for 1.6
        seconds and ran each flight twice. One controller held the gates at
        their last observed positions. The other continued to forecast their
        motion. Both still received the drone’s flight state.
      </p>
      <p>
        I scored the first gate reached during the blackout. Holding the last
        observation led to {count(sight.n - sight.hold.passed)} misses in{" "}
        {count(sight.n)} attempts. With the forecast, the drone cleared that
        gate in all {count(sight.flight.passed)} attempts.
      </p>
      <AblationFigure />
    </>
  );
}

function Learning() {
  const { tick, runs } = finalStudy.sample;
  const i = runs.stay.decision.passed;
  const a = runs.stay.crossings[i],
    b = runs.change.crossings[i];
  const training = finalStudy.compute.training.byActor.joint.branches.train;
  const q = confirmation.test;
  const second = refitStudy.forecast.second.last;
  return (
    <>
      <h2 id="pilot">Training the steering policy</h2>
      <p>
        I first trained the actor to imitate the planner, then used
        reinforcement learning to improve its commands. When a drone clips a
        rim, the useful training signal is how a change in steering several
        frames earlier would have affected the crossing. I estimated that effect
        in two ways.
      </p>
      <p>
        <strong>Flight model.</strong> I rewarded forward speed and penalised
        crossings near the rim. Backpropagating through seven steps of the
        flight model gave me a gradient, an estimate of how the score would
        change with a small adjustment to the first command.
      </p>
      <p>
        <strong>Paired flights.</strong> The flight model approximates MuJoCo’s
        dynamics. To measure the effect directly in MuJoCo, I ran two flights
        from the same state, varied the first 100 ms of steering and let the
        same policy fly for another 1.1 seconds. I trained a network to predict
        the difference in cost between those flights.
      </p>
      <p>
        I combined <a href="#actor-gradients">the two gradients</a> to update
        the actor. The figures label this policy <strong>Joint</strong>.
      </p>
      <SignalFigure />
      <p>
        In {q.survival.pairs} of {count(q.total.n)} test pairs, only one command
        kept the drone flying for the full 1.2 seconds. The network selected
        that command {q.survival.learned.correct} times. Choosing the command
        with greater forward acceleration gave {q.survival.axial.correct}{" "}
        correct decisions.
      </p>
      <h3>Correcting the distance estimate</h3>
      <p>
        A small gate nearby can occupy the same number of pixels as a larger one
        further away. My initial distance estimate assumed a radius of 75 cm for
        every gate. That put the smallest gates, with a radius of 69.5 cm,
        further away than they actually were.
      </p>
      <p>
        As the drone approaches, the change in the ring’s apparent size gives a
        second estimate of its distance. I used the drone’s known motion to fit
        the gate radius and swing together over up to 28 frames. A{" "}
        {count(refitStudy.forecast.parameters)}-parameter network learned{" "}
        <a href="#ref-gain">how much to trust the fit</a>.
      </p>
      <p>
        I evaluated the forecast for the second gate ahead, using the last frame
        before the blackout. At a two-second horizon, the mean error fell from{" "}
        {(100 * second.methods.shared).toFixed(1)} to{" "}
        {(100 * second.methods.learned).toFixed(1)} cm.
      </p>
      <ResultFigure />
      <p>
        The largest errors persisted. Allowing 10 cm for the drone leaves 59.5
        cm of clearance from the centre of the smallest gate. Both methods
        produced {second.above.learned} forecasts with errors above that
        threshold.
      </p>
      <h2 id="speed">Learning when to accelerate</h2>
      <p>
        Steering is only one way to correct a crossing. In one training flight,
        the drone reached gate six at {a[0].toFixed(3)} seconds,{" "}
        {(100 * Math.abs(a[1])).toFixed(1)} cm to the side of the centre. It
        missed the opening by {(-100 * a[4]).toFixed(1)} cm.
      </p>
      <p>
        I replayed the flight from {(tick / 10).toFixed(1)} seconds with a
        larger forward tilt for 200 ms. The drone reached the gate{" "}
        <strong>{Math.round(1000 * (a[0] - b[0]))} ms earlier</strong>. Its
        lateral error fell to {(100 * Math.abs(b[1])).toFixed(1)} cm, leaving{" "}
        {(100 * b[4]).toFixed(1)} cm of clearance.
      </p>
      <p>
        To learn when a change in speed helps, I kept the steering policy fixed
        and compared pairs of 1.6-second flights. One followed the original
        command. In the other, I increased or decreased forward tilt for the
        first 200 ms.
      </p>
      <p>
        Across five training runs, only {training.flips} of{" "}
        {count(training.pairs)} pairs had a crash in one flight and none in the
        other. A binary reward would have assigned the same score to almost
        every pair. Instead, I scored forward progress and clearance from the
        rim, with an additional penalty for a miss.
      </p>
      <p>
        I trained a <strong>pace network</strong> to predict the difference in
        score. Every 300 ms, it evaluates whether to accelerate, slow down or
        keep the current command.
      </p>
      <p>
        The final controller would have rejected the adjustment at gate six. The
        network <a href="#pace-intervention">recommended accelerating</a>, but
        the last observation was {runs.stay.decision.age[0].toFixed(1)} seconds
        old. The controller only accepts a change if it has seen the gate within
        the last 0.2 seconds.
      </p>
    </>
  );
}
function RaceResult() {
  const panel = finalStudy.panels[0];
  const current = panel.rows.find((r) => r.id === finalStudy.main)!;
  const pair = finalStudy.transitions.pulse;
  const previous = panel.rows.find((r) => r.id === pair.earlier)!;
  const normal = finalStudy.panels
    .find((p) => p.speed === panel.speed && p.gap === 0)!
    .rows.find((r) => r.id === current.id)!;
  const bySeven = (id: string) =>
    finalStudy.curve.lines.find((row) => row.id === id)!.by[
      Math.round(7 / finalStudy.curve.tickSeconds)
    ];
  const byEight = (id: string) =>
    finalStudy.deadline.find((row) => row.id === id)!.count;
  const controllers = [
    "pulse",
    "old",
    "motion",
    "policy",
    "dreamer",
    "mpc",
  ].map((id) => panel.rows.find((r) => r.id === id)!);
  return (
    <>
      <h2 id="results">Lap time and finish rate</h2>
      <p>
        I evaluated six controllers on {count(finalStudy.layouts)} unseen
        courses. Five training seeds gave {count(current.n)} starts per
        controller. Each comparison used the same starting positions, wind and
        gate trajectories.
      </p>
      <p>
        <strong>Joint + pace</strong> is the controller shown in the video.{" "}
        <strong>Previous</strong> is the earlier version without the pace
        network. With continuous vision, Joint + pace finished{" "}
        {count(normal.finished)} of {count(current.n)} races. The table shows
        the same courses with a {panel.gap}-second camera blackout and peak gate
        speed of {panel.speed} m/s.
      </p>
      <p>
        Mean lap time excludes unfinished races, which can favour a controller
        that crashes on slower courses. The “By 8 s” column counts how many
        starts resulted in a finish within eight seconds.
      </p>
      <table
        className={local.report + " " + local.comparison}
        aria-label="Six racing controllers with a camera blackout"
      >
        <thead>
          <tr>
            <th scope="col">Controller</th>
            <th scope="col">By 8 s</th>
            <th scope="col">Finished</th>
            <th scope="col">Mean (s)</th>
          </tr>
        </thead>
        <tbody>
          {controllers.map((row) => (
            <tr key={row.id} data-controller={row.id}>
              <th scope="row">
                {row.id === "pulse" ? (
                  <strong>Joint + pace (ours)</strong>
                ) : row.id === "old" ? (
                  "Previous"
                ) : (
                  row.name
                )}
              </th>
              <td>{count(byEight(row.id))}</td>
              <td>{count(row.finished)}</td>
              <td>{row.seconds.toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Joint + pace finished {count(current.finished)} races (
        {pct(current.pct)}), {previous.finished - current.finished} fewer than
        the previous version. Across the {count(pair.both)} races both
        completed, it was <strong>{Math.round(-pair.mean)} ms faster</strong>{" "}
        per lap on average (95% interval, {Math.round(-pair.ci[1])}–
        {Math.round(-pair.ci[0])} ms).
      </p>
      <p>
        Figure 6 shows where the time savings mattered. By seven seconds, Joint
        + pace had finished {count(bySeven(current.id))} races against{" "}
        {count(bySeven(previous.id))} for the previous controller. By eight
        seconds, the gap had narrowed from{" "}
        {count(bySeven(current.id) - bySeven(previous.id))} to{" "}
        {count(byEight(current.id) - byEight(previous.id))} races.
      </p>
      <PaceFigure />
      <h3>How much did the paired flights help?</h3>
      <p>
        To isolate the second steering gradient, I trained another actor using
        only backpropagation through time (BPTT) in the flight model.{" "}
        <strong>BPTT + pace</strong> used the same planner and its own pace
        network.
      </p>
      <p>
        Both controllers finished {count(current.finished)} races. On courses
        both completed, Joint + pace was 21 ms faster on average. The 95%
        interval ranged from 8 ms slower to 53 ms faster. These results leave
        the benefit of the second steering gradient uncertain.
      </p>
      <p>
        All <a href="#sweep">gate speed and blackout experiments</a> used
        MuJoCo. The controller relies on simulator-provided flight state and
        colour-coded gates that follow elliptical paths. Performance on a
        physical Crazyflie remains untested.
      </p>
    </>
  );
}
export function CrazyflieArticle() {
  return (
    <main className="page writing-page writing-layout">
      <ArticleContents />
      <article
        className={
          "page-shell writing-post-shell writing-content " +
          styles.article +
          " " +
          local.post
        }
      >
        <header className={styles.header}>
          <h1>{title}</h1>
          <div className={styles.headerBottom}>
            <div className={styles.meta}>
              <time dateTime="2026-12-28">28 Dec 2026</time>
              <span>Dun Li Chan</span>
            </div>
            <nav className={styles.resources} aria-label="Crazyflie resources">
              <ResourceLink href={repo}>GitHub</ResourceLink>
            </nav>
          </div>
        </header>
        <p className={styles.lead}>
          I trained a simulated Crazyflie to race through eight moving gates.
          The dashed blue circle in the video shows where the drone expects the
          next gate to be by the time it gets there.
        </p>
        <Flight />
        <Architecture />
        <Forecasts />
        <Learning />
        <RaceResult />
        <h2 id="notes">Technical details</h2>
        <ExperimentNotes>
          <ArticleDisclosure
            className={styles.disclosure}
            summary="Gate motion, flight dynamics and planning"
          >
            <p>
              The dashed circle shows the predicted gate position at arrival.
              The solid circle shows the recorded position at the same instant.
            </p>
            <StepFigure />
            <p>
              For each axis of the swing I estimate the offset <var>c</var> from
              the middle, velocity <var>v</var> and angular frequency{" "}
              <var>ω</var>. The displacement after <var>τ</var> seconds is
            </p>
            <Formula
              num={1}
              label="Predicted gate displacement"
              tex={String.raw`\Delta p=c(\cos \omega\tau-1)+\frac{v}{\omega}\sin \omega\tau.`}
            />
            <p>
              I estimate <var>τ</var> by interpolating between the flight steps
              on either side of the gate plane. The forecast assumes the gate
              continues along the same ellipse.
            </p>
            <p>
              I synthesised the audio from motor thrust sampled at 200 Hz, using{" "}
              <a href="#ref-motors">Bitcraze’s measurements</a> to estimate each
              propeller’s speed.
            </p>
          </ArticleDisclosure>
          <ArticleDisclosure
            className={styles.disclosure}
            summary="How I trained the actor and the pace network"
          >
            <p>
              For each steering pair, I applied opposite adjustments to the same
              command, starting from identical wind, motor state and camera
              history. I fitted a slope <var>g</var> to the difference in cost
              using the commands after clipping.
            </p>
            <Formula
              num={2}
              label="Paired steering cost"
              tex={String.raw`g_\phi^\top (u^+ - u^-)\approx C^+-C^-.`}
            />
            <p>
              Each actor update combines the fitted slope, held fixed during the
              update, with the gradient through seven steps of the flight model.
              Training used 16 rounds of 128 flights per seed.
            </p>
            <p>
              For pace training, I froze the actor and adjusted normalised
              forward tilt by +0.34 or −0.34 for two steps. The actor controlled
              the remaining 14 steps of each 1.6 s{" "}
              <a href="#ref-rollout">rollout</a>.
            </p>
            <Formula
              num={3}
              label="Training target for a pace change"
              tex={String.raw`\Delta R_a=R(a)-R(0).`}
            />
            <p>
              I divided distance travelled by 4 m/s to express progress in
              seconds, penalised low clearance and subtracted two seconds for a
              miss. The pace network has 80 inputs, hidden layers of 96 and 64
              units, and one output per direction. The Huber loss applies only
              to the direction tested in each pair.
            </p>
            <p>
              The repository includes 14,531 training pairs from one of the five
              runs. The pace network accounts for{" "}
              {count(finalStudy.compute.counts.joint.pace)} of the controller’s{" "}
              {count(finalStudy.compute.counts.joint.full)} parameters. A change
              requires a predicted gain above 5 ms and must pass the steering
              checks. Pace adjustments stop after gate six.
            </p>
          </ArticleDisclosure>
          <ArticleDisclosure
            className={styles.disclosure}
            summary="How gate speed and camera timing affected lap time"
          >
            <p id="sweep">
              I chose the settings on 1,280 validation courses before testing.
              PPO learned from sampled flights and had its own pace network. I
              used <a href="#ref-dreamer">DreamerV3</a> to correct a base
              controller. The model predictive controller (MPC) searched for
              commands using a flight model.
            </p>
            <p>
              Each row below uses Joint + pace on the same 2,048 unseen courses
              and five training seeds. Mean time includes finishers only.
            </p>
            <table
              className={local.report + " " + local.comparison}
              aria-label="Joint plus pace across six race conditions"
            >
              <thead>
                <tr>
                  <th scope="col">Gate (m/s)</th>
                  <th scope="col">Off (s)</th>
                  <th scope="col">Finished</th>
                  <th scope="col">Mean (s)</th>
                </tr>
              </thead>
              <tbody>
                {[...finalStudy.panels]
                  .sort((a, b) => a.speed - b.speed || a.gap - b.gap)
                  .map((panel) => {
                    const row = panel.rows.find(
                      (r) => r.id === finalStudy.main,
                    )!;
                    return (
                      <tr key={panel.speed + "-" + panel.gap}>
                        <th scope="row">{panel.speed.toFixed(1)}</th>
                        <td>{panel.gap.toFixed(1)}</td>
                        <td>{count(row.finished)}</td>
                        <td>{row.seconds.toFixed(3)}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            <p>
              With the camera off for 1.6 seconds, doubling peak gate speed from
              1 to 2 m/s changed the mean by just 3 ms. At 2 m/s, turning the
              camera off for two seconds added 694 ms compared with continuous
              vision.
            </p>
          </ArticleDisclosure>
        </ExperimentNotes>

        <section className={styles.references} aria-labelledby="references">
          <h2 id="references">References</h2>
          <ol className={styles.referenceList}>
            <li id="ref-diff">
              <p>
                Fanxing Li et al.{" "}
                <a href="https://arxiv.org/html/2610.31617v1">DiffDreamer</a>. I
                adapted the coupled rollouts and two reward paths in Section
                III. I took the gate speeds and controller families from their
                Table II in Section IV. I used eight moving gates per race.
                Their test counts crossings over 512 steps.
              </p>
            </li>
            <li id="ref-dreamer">
              <p>
                Danijar Hafner et al.{" "}
                <a href="https://arxiv.org/abs/2301.04104">DreamerV3</a>. I used
                the{" "}
                <a href="https://github.com/danijar/dreamerv3/tree/e01491fad6434b2245a3b8ca201dd7faedcc458c">
                  JAX implementation
                </a>{" "}
                at revision e01491f.
              </p>
            </li>
            <li id="ref-gain">
              <p>
                Guy Revach et al.{" "}
                <a href="https://arxiv.org/abs/2107.10043">KalmanNet</a>. I
                borrowed the idea of learning how much to trust an update. I
                used five scalar gains on a nonlinear fit.
              </p>
            </li>
            <li id="ref-varpro">
              <p>
                Dianne P. O’Leary and Bert W. Rust.{" "}
                <a href="https://www.cs.umd.edu/~oleary/software/varpro.pdf">
                  Variable projection for nonlinear least squares problems
                </a>
                . Equations 3–6 give the elimination step I used for the gate
                fit.
              </p>
            </li>
            <li id="ref-rollout">
              <p>
                Michail G. Lagoudakis and Ronald Parr.{" "}
                <a href="https://ijcai.org/proceedings/2003/0226.pdf#page=2">
                  Approximate Policy Iteration using Large-Margin Classifiers
                </a>
                , Section 4. I ran the current controller after a short
                intervention. I fitted the difference in return so I could also
                leave the command alone.
              </p>
            </li>
            <li id="ref-model">
              <p>
                I used the mass and inertia from{" "}
                <a href="https://github.com/google-deepmind/mujoco_menagerie/blob/main/bitcraze_crazyflie_2/cf2.xml">
                  MuJoCo Menagerie
                </a>{" "}
                and the{" "}
                <a href="https://github.com/learnsyslab/crazyflow/blob/9e85b645e20def1cce7c7da840e8bd6d2fe4b487/crazyflow/drones/cf2x_L250.xml">
                  Crazyflow geometry
                </a>{" "}
                for the render.
              </p>
            </li>
            <li id="ref-motors">
              <p>
                Bitcraze.{" "}
                <a href="https://www.bitcraze.io/documentation/repository/crazyflie-firmware/master/functional-areas/pwm-to-thrust/">
                  Crazyflie 2.x thrust and RPM measurements
                </a>
                .
              </p>
            </li>
          </ol>
        </section>
        <section className={styles.citation} aria-labelledby="citation">
          <h2 id="citation">Cite this post</h2>
          <pre>
            <code>{`@misc{chan2026crazyflie,
  title = {Teaching a {Crazyflie} drone to race with reinforcement learning},
  author = {Chan, Dun Li},
  year = {2026},
  month = {dec},
  howpublished = {\\url{https://dunlichan.com/writings/crazyflie-racing/}},
  note = {Blog post}
}`}</code>
          </pre>
        </section>
      </article>
    </main>
  );
}

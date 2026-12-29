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
  "I trained a Crazyflie in MuJoCo to predict where eight moving gates will be and learn when to accelerate through them.";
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
      <h2 id="simulation">The simulation</h2>
      <p>
        I built an eight-gate course in MuJoCo. Each ring swings in an ellipse
        at up to 2 m/s. I varied the layout, gate sizes, wind and starting
        state. A run ends when the drone clears all eight gates, misses one,
        leaves the allowed flight region or runs out of time.
      </p>
      <p>
        The inset shows the drone’s input. Each gate has its own color in a 112
        × 84 image. The simulator also gives me the drone’s position,
        orientation, velocity, motor speeds and the number of gates it’s passed.
      </p>
      <p>
        I logged each motor’s thrust at 200 Hz and used{" "}
        <a href="#ref-motors">Bitcraze’s RPM measurements</a> to synthesize the
        sound in the video.
      </p>
      <h2 id="prediction">The world model</h2>
      <p>
        I borrowed an idea from <a href="#ref-diff">DiffDreamer</a>. Learn how
        the gates move and use the physics I already know to predict the flight.
        The two predictions have to agree on where the drone and the opening
        will meet.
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
        At the edge of its swing, a gate’s sideways speed drops to zero. If I
        just extrapolate its velocity, I’ll aim at a stationary gate while the
        real one swings back.
      </p>
      <p>
        I fit a circle to each visible ring. A gated recurrent unit (GRU) keeps
        a memory of the sightings for each gate and estimates the center,
        frequency and phase of its swing. The dashed blue circle in the video
        shows where I expect the next gate to be when I reach it.
      </p>
      <p>
        Two seconds ahead, the GRU’s mean error was{" "}
        <strong>{(100 * test.mean[2]).toFixed(1)} cm</strong>. Fitting 49
        candidate frequencies to the same observations gave{" "}
        {(100 * test.mean[4]).toFixed(1)} cm. I could score both gates on{" "}
        {test.courses} of 512 flights.
      </p>
      <RacingFigure />
      <h3>Where will the drone be?</h3>
      <p>
        The actor is the network that proposes a steering command. I simulate 17
        steps of flight with a differentiable physics model. The planner checks
        where that path crosses the next two gate planes and corrects the
        commands to bring the drone closer to the center of each opening. I send
        the first command and replan 100 ms later.
      </p>
      <p>
        On the 512 courses in Figure 2, the actor alone cleared{" "}
        {scores.flight.gates.toFixed(2)} gates on average at a peak gate speed
        of 2 m/s. With the planner it cleared all eight on every run.
      </p>
      <h3>Testing the forecast</h3>
      <p>
        I switched the camera off for 1.6 seconds. The drone still knew its own
        state. If I held the gates at their last estimated positions, it cleared
        the first gate during the blackout on {count(sight.hold.passed)} of{" "}
        {count(sight.n)} attempts. Predicting the motion got it through all{" "}
        {count(sight.flight.passed)}.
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
  const q = confirmation.test;
  const second = refitStudy.forecast.second.last;
  return (
    <>
      <h2 id="pilot">Reinforcement learning</h2>
      <p>
        I first trained the actor to imitate the planner. Then I fine-tuned it
        with two signals. I call the combination <strong>Joint</strong>.
      </p>
      <p>
        <strong>Physics gradient.</strong> I reward forward progress and
        penalize misses and close calls. Backpropagating that reward through
        seven steps of the flight model tells me how to change a command to
        improve the predicted flight.
      </p>
      <p>
        <strong>Learned gradient.</strong> I start two MuJoCo flights from the
        same state, change the first 100 ms of steering and let the policy fly
        for another 1.1 seconds. I train a network to predict the difference in
        cost and differentiate that prediction with respect to the command.
      </p>
      <p>
        I combine <a href="#actor-gradients">both gradients</a> when I update
        the actor. The second one lets the actor learn from what actually
        happened in MuJoCo, even when my flight model got the turn wrong.
      </p>
      <SignalFigure />
      <p>
        Only {q.survival.pairs} of {count(q.total.n)} command pairs changed
        whether the drone survived. The network chose the surviving command{" "}
        {q.survival.learned.correct} times. Choosing by forward acceleration
        alone got {q.survival.axial.correct} right.
      </p>
      <h3>Estimating the size of a gate</h3>
      <p>
        A small gate up close can look like a large one farther away. The gates
        have radii of 69.5 to 80.5 cm. Assuming 75 cm made me overestimate the
        distance to smaller gates.
      </p>
      <p>
        I know how far the drone moves between images, so I used up to 28
        sightings to fit the size and swing together. I trained a{" "}
        {count(refitStudy.forecast.parameters)}-parameter network to decide how
        much of that fit to keep.
      </p>
      <p>
        This time I made the forecast just before the blackout. Two seconds
        later, the mean error on the second gate fell from{" "}
        {(100 * second.methods.shared).toFixed(1)} to{" "}
        {(100 * second.methods.learned).toFixed(1)} cm. I still had{" "}
        {second.above.learned} errors over 59.5 cm either way. That’s all the
        clearance I have in the smallest gate.
      </p>
      <ResultFigure />
      <h2 id="speed">Learning when to accelerate</h2>
      <p>
        On one training flight the drone missed gate six by{" "}
        {(-100 * a[4]).toFixed(1)} cm. I rewound to {(tick / 10).toFixed(1)}{" "}
        seconds and increased forward tilt for 200 ms. The drone arrived{" "}
        <strong>{Math.round(1000 * (a[0] - b[0]))} ms earlier</strong> and
        cleared the same gate by {(100 * b[4]).toFixed(1)} cm. By the time the
        slower drone got there, the opening had moved out of its path.
      </p>
      <p>
        I trained a pace network on 14,531 pairs of flights like this. Every 300
        ms it can speed up, slow down or leave the command alone. Each change
        lasts 200 ms. I call the full controller{" "}
        <strong>Joint + pace (ours)</strong>.
      </p>
      <p>
        In that example the network{" "}
        <a href="#pace-intervention">picked the faster command</a>. In a race I
        only allow acceleration if I’ve seen the next gate in the last 0.2
        seconds. The last sighting was {runs.stay.decision.age[0].toFixed(1)}{" "}
        seconds old, so the check would have blocked it.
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
      <h2 id="results">Race results</h2>
      <p>
        I raced each controller on {count(finalStudy.layouts)} unseen courses
        with five training seeds. That’s {count(current.n)} starts per
        controller. I matched starting states, wind and gate motion across runs.
      </p>
      <p>
        With continuous vision, Joint + pace finished{" "}
        <strong>
          {count(normal.finished)} of {count(normal.n)}
        </strong>{" "}
        flights. With a {panel.gap} s camera blackout it finished{" "}
        <strong>
          {count(current.finished)} of {count(current.n)} ({pct(current.pct)})
        </strong>
        .
      </p>
      <p>
        The six controllers below ran the blackout experiment at a peak gate
        speed of {panel.speed} m/s. I counted how many finished by eight seconds
        to keep slow and unfinished runs in the comparison.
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
        Mean times use finishers only. “Previous” is my controller before I
        trained the pace network. BPTT and PPO use the same planner with their
        own pace networks. DreamerV3 learns a correction to a base controller.
        MPC optimizes commands using a flight model.
      </p>
      <PaceFigure />
      <p>
        On the {count(pair.both)} flights both versions finished, Joint + pace
        averaged <strong>{Math.round(-pair.mean)} ms faster</strong> than my
        previous controller (95% interval, {Math.round(-pair.ci[1])}–
        {Math.round(-pair.ci[0])} ms). It finished{" "}
        {count(byEight(current.id) - byEight(previous.id))} more races by eight
        seconds and {previous.finished - current.finished} fewer overall.
      </p>
      <p>
        BPTT + pace matched my finish count. My 21 ms lead was inconclusive. The
        95% interval ranged from 8 ms slower to 53 ms faster. I also{" "}
        <a href="#sweep">varied gate speed and blackout duration</a>.
      </p>
      <p>
        All of this is in simulation. The labeled pixels and exact drone state
        make tracking easier. I score crossings with a 10 cm margin and haven’t
        tested the controller on a physical Crazyflie yet.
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
          I trained a Crazyflie to race through eight moving gates in MuJoCo.
          The hardest part was deciding when to get to each gate. Sometimes the
          best way to clear a turn was to speed up.
        </p>
        <Flight />
        <Architecture />
        <Forecasts />
        <Learning />
        <RaceResult />
        <h2 id="notes">A closer look</h2>
        <ExperimentNotes>
          <ArticleDisclosure
            className={styles.disclosure}
            summary="Gate motion, flight dynamics and planning"
          >
            <p>
              Try moving the slider through the second lap. The dashed circle is
              my forecast for when the drone reaches the gate. The solid circle
              shows where the gate actually was at that time.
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
              I find <var>τ</var> by interpolating between the two flight steps
              on either side of the gate. If I brake, the crossing moves later
              and I have to aim at a different point on the swing. This assumes
              the gate keeps moving on the same ellipse.
            </p>
          </ArticleDisclosure>
          <ArticleDisclosure
            className={styles.disclosure}
            summary="How I trained the actor and the pace network"
          >
            <p>
              For steering I tried opposite changes to one command. I kept the
              wind, motor state and camera history identical up to that point. I
              fitted a slope <var>g</var> to the cost difference between the two
              flights, using the commands after clipping.
            </p>
            <Formula
              num={2}
              label="Paired steering cost"
              tex={String.raw`g_\phi^\top (u^+ - u^-)\approx C^+-C^-.`}
            />
            <p>
              I held that slope fixed during each actor update. I added it to
              the gradient through seven flight steps, where I charged for
              crossing off center and rewarded forward speed. I ran 16 rounds of
              128 flights per seed.
            </p>
            <p>
              For pace I kept the actor fixed. I compared the original command
              with a change of +0.34 or −0.34 in normalized forward tilt for two
              steps. I let the actor fly the remaining 14 steps of each 1.6 s{" "}
              <a href="#ref-rollout">rollout</a>.
            </p>
            <Formula
              num={3}
              label="Training target for a pace change"
              tex={String.raw`\Delta R_a=R(a)-R(0).`}
            />
            <p>
              I scored progress in seconds at 4 m/s, penalized tight crossings
              and charged two seconds for a miss. The network has 80 inputs, two
              hidden layers of 96 and 64 units and one output per direction. I
              used a Huber loss on the direction I tried.
            </p>
            <p>
              The pace network accounts for{" "}
              {count(finalStudy.compute.counts.joint.pace)} of{" "}
              {count(finalStudy.compute.counts.joint.full)} parameters. It only
              changes the command if the predicted gain exceeds 5 ms and the
              steering checks pass. After gate six I leave pace alone.
            </p>
          </ArticleDisclosure>
          <ArticleDisclosure
            className={styles.disclosure}
            summary="How gate speed and camera timing affected lap time"
          >
            <p id="sweep">
              I chose the settings on 1,280 validation courses before testing.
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

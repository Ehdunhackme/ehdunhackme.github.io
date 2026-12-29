import { ArticleDisclosure } from "./article-disclosure";
import { Equation } from "./article-equation";
import evidence from "./crazyflie-confirmation.json";
import styles from "./smollertts.module.css";
import local from "./crazyflie.module.css";

const comma = (n: number) => n.toLocaleString("en-US");
const percent = (q: number) => (q * 100).toFixed(1) + "%";
const sign = (x: number) =>
  x < 0 ? "−" + Math.abs(x).toFixed(1) : x.toFixed(1);
const q = evidence.test;
const peak = Math.max(
  ...q.linearGrid.counts.flat(),
  ...q.fittedGrid.counts.flat(),
);
const heat = [
  "#453352",
  "#5f466e",
  "#7b5686",
  "#995f90",
  "#b7648b",
  "#d17482",
  "#ed907c",
  "#f5b189",
  "#ffdfae",
];

function Axes({
  limit = 0.4,
  xlabel,
  ylabel,
}: {
  limit?: number;
  xlabel: string;
  ylabel: string;
}) {
  return (
    <>
      <rect x={44} y={10} width={166} height={166} fill="var(--bg)" />
      {[-1, -0.5, 0, 0.5, 1].map((r) => {
        const x = 127 + 83 * r,
          y = 93 - 83 * r;
        return (
          <g key={r}>
            <path d={`M${x} 10v166 M44 ${y}h166`} className={local.grid} />
            <text x={x} y={192}>
              {r ? sign(r * limit) : "0"}
            </text>
            <text x={38} y={y + 4} textAnchor="end">
              {r ? sign(r * limit) : "0"}
            </text>
          </g>
        );
      })}
      <rect className={local.frame} x={44} y={10} width={166} height={166} />
      <text x={127} y={211}>
        {xlabel}
      </text>
      <text transform="translate(8 93) rotate(-90)">{ylabel}</text>
    </>
  );
}

type Crossing = {
  plus_y: number;
  plus_z: number;
  minus_y: number;
  minus_z: number;
  plus_radius: number;
  gate: number;
  plus_margin: number;
  minus_margin: number;
};
function Aperture({ r }: { r: Crossing }) {
  const limit =
    Math.ceil(
      2.5 *
        Math.max(
          0.4,
          r.plus_radius,
          Math.abs(r.plus_y) + 0.14,
          Math.abs(r.minus_y) + 0.14,
          Math.abs(r.plus_z) + 0.14,
          Math.abs(r.minus_z) + 0.14,
        ),
    ) * 0.4;
  const s = 83 / limit;
  const pos = [
    {
      x: 127 + s * r.plus_y,
      y: 93 - s * r.plus_z,
      color: "var(--chart-own)",
      mark: "+",
    },
    {
      x: 127 + s * r.minus_y,
      y: 93 - s * r.minus_z,
      color: "var(--chart-small)",
      mark: "−",
    },
  ];
  return (
    <svg
      role="img"
      aria-label={`Two possible crossings at gate ${r.gate}. Signed clearances are ${(100 * r.plus_margin).toFixed(1)} and ${(100 * r.minus_margin).toFixed(1)} centimetres.`}
      viewBox="0 0 225 216"
    >
      <Axes
        limit={limit}
        xlabel="Lateral offset (m)"
        ylabel="Height offset (m)"
      />
      <circle
        cx="127"
        cy="93"
        r={r.plus_radius * s}
        fill="none"
        stroke="var(--strong)"
        strokeWidth={1.6}
      />
      <circle
        cx="127"
        cy="93"
        r={(r.plus_radius - 0.1) * s}
        fill="none"
        stroke="var(--muted)"
        strokeDasharray="4 3"
      />
      <path
        d={`M${pos[0].x} ${pos[0].y} L${pos[1].x} ${pos[1].y}`}
        fill="none"
        stroke="var(--muted)"
      />
      {pos.map((p) => (
        <g key={p.mark} transform={`translate(${p.x} ${p.y})`}>
          <circle
            r={s * 0.1}
            fill={p.color}
            fillOpacity={0.28}
            stroke={p.color}
          />
          <circle r="1.7" fill={p.color} />
          <text
            y={p.y < 93 ? 22 : -15}
            fill={p.color}
            fontSize={15}
            fontWeight={700}
          >
            {p.mark}
          </text>
        </g>
      ))}
    </svg>
  );
}

function CostDensity({
  grid,
  name,
}: {
  grid: typeof q.linearGrid;
  name: string;
}) {
  const paths = heat.map(() => "");
  const scale = 166 / 32;
  grid.counts.forEach((col, x) =>
    col.forEach((count, y) => {
      if (count === 0) return;
      const bin = Math.round(
        ((heat.length - 1) * Math.log(count)) / Math.log(peak),
      );
      paths[bin] +=
        `M${44 + x * scale} ${10 + (31 - y) * scale}h${scale}v${scale}h-${scale}Z`;
    }),
  );
  return (
    <svg
      role="img"
      aria-label={
        name +
        " prediction on " +
        comma(grid.n) +
        " pairs. " +
        comma(grid.outside) +
        " outside the displayed range."
      }
      viewBox="0 0 225 216"
    >
      <Axes xlabel="Measured cost difference" ylabel="Prediction" />
      <g shapeRendering="crispEdges">
        {paths.map((d, i) => d && <path key={i} d={d} fill={heat[i]} />)}
      </g>
      <path
        d="M44 176L210 10"
        stroke="var(--strong)"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />
      <rect className={local.frame} x={44} y={10} width={166} height={166} />
    </svg>
  );
}

export function SignalFigure() {
  const x: Crossing | null = q.example;
  return (
    <figure className={local.figure} id="fig-4">
      <div className={local.paper + " " + local.plot}>
        <div className={x ? local.paths : local.pair}>
          {x && (
            <div>
              <div className={local.label}>
                <b>A</b>Gate {x.gate}, two commands
              </div>
              <Aperture r={x} />
            </div>
          )}
          <div>
            <div className={local.label}>
              <b>{x ? "B" : "A"}</b>Forward acceleration
            </div>
            <CostDensity grid={q.linearGrid} name="Forward acceleration" />
          </div>
          <div>
            <div className={local.label}>
              <b>{x ? "C" : "B"}</b>Learned slope
            </div>
            <CostDensity grid={q.fittedGrid} name="Learned slope" />
          </div>
        </div>
        <div className={local.key}>
          <span>
            <i
              className={local.dashed}
              style={{ borderColor: "var(--strong)" }}
            />
            Exact prediction
          </span>
          <span>
            1
            <svg
              aria-hidden="true"
              viewBox="0 0 90 10"
              style={{ width: 90, height: 10 }}
            >
              {heat.map((color, i) => (
                <rect
                  key={color}
                  x={10 * i}
                  y={0}
                  width={10}
                  height={10}
                  fill={color}
                />
              ))}
            </svg>
            {comma(peak)} pairs per bin (log)
          </span>
        </div>
      </div>
      <figcaption>
        <strong>Figure 4.</strong>{" "}
        {x && (
          <>
            <b>A</b> At gate {x.gate}, one turn cleared the rim by{" "}
            {(x.plus_margin * 100).toFixed(1)} cm. The other missed by{" "}
            {(-x.minus_margin * 100).toFixed(1)} cm.{" "}
          </>
        )}
        <b>{x ? "B, C" : "A, B"}</b> The diagonal marks exact agreement between
        predicted and measured cost changes.
      </figcaption>
    </figure>
  );
}

export function ActionTest() {
  return (
    <>
      <h4 id="one-command">What does one command change?</h4>
      <p>
        I went back to a miss at gate two. Just before the turn, the gate
        forecast was off by 5 cm. The drone missed by 45 cm. I checked the
        thrust on each motor. I’d asked one for 0.230 N. It could give me 0.115
        N.
      </p>
      <p>
        I limited how hard I could climb while turning. But should I have turned
        earlier? I saved the simulator just before a command and flew from there
        twice. I changed the first 100 ms and let the same policy fly both
        attempts for another 1.1 s.
      </p>
      <p>
        At first I penalized crashes and close calls. I tried 9,719 pairs of
        commands. Only 33 changed whether the flight failed. Predicting zero
        gave a smaller squared error than the network.
      </p>
      <p>
        I added a reward for forward progress and a steeper penalty near the
        rim. Call the resulting cost <var>C</var>. I used the state <var>z</var>{" "}
        and original command <var>u</var> to predict how much extra cost I’d pay
        for choosing one command over the other.
      </p>
      <div className={local.formula} id="eq-5">
        <Equation
          label="Directional cost prediction from the difference in projected commands"
          latex={String.raw`\begin{aligned}
        \widehat{\Delta C}&=g_\phi(z,u)^\top (u^+ - u^-) \\
        \Delta C&=C^+-C^- .
      \end{aligned}`}
        />
        <span>(5)</span>
      </div>
      <p>
        I tested (5) on {comma(q.total.n)} command pairs from 512 new courses.
        Predicting from forward acceleration alone gave a root mean squared
        error of {q.rmse.axial.toFixed(3)}. I got {q.rmse.est.toFixed(3)} with
        the learned slope.
      </p>
      <p>
        On {q.survival.pairs} pairs one command failed within 1.2 s and the
        other survived. The network picked the survivor{" "}
        <strong>{q.survival.learned.correct} times</strong>. The acceleration
        estimate picked it {q.survival.axial.correct} times. Those pairs came
        from {q.survival.courses} courses.
      </p>
      {q.example && (
        <p>
          Look at the miss in Figure 4A. The network got the sign right. It
          expected the red command to save {(-q.example.estimate).toFixed(3)} in
          cost. It saved {(-q.example.cost).toFixed(3)}. I went back and summed
          the squared residuals. The {q.survival.pairs} pairs with different
          outcomes accounted for{" "}
          <strong>
            {percent(q.tail.share)} of the network’s squared error
          </strong>
          .
        </p>
      )}
      <p>
        I used the learned slope to update the first command. I also
        differentiated the next seven steps through the flight model. I call the
        policy trained with both gradients <strong>Paired RL</strong> (Figure
        1B). I retrained it with each gradient on its own.
      </p>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="Two gradients for one policy update"
      >
        <p>
          I added a correction to the student. Its 74 inputs include estimates
          of where each gate will be when I arrive, how fast it’ll be moving and
          how far I’ll drift by then. I also put the learned error estimates
          back in. Two hidden layers of 192 units add 52,035 parameters. The
          whole controller uses 971,731, including the frozen observer and
          student.
        </p>
        <p>
          I collected 1,280 more imitation flights per seed, weighting decisions
          just before tight crossings up to four times as much. The weight comes
          from the clearance I measured afterwards. I kept the updated student
          as a control. I also kept the climb limit the same across every
          adaptation.
        </p>
        <p>
          I used the motor mixer to compute the largest extra thrust d that any
          motor needed above the mean. I capped the mean thrust request at 0.115
          − 0.45d newtons, subject to a floor on the vertical command. The
          motors can still saturate. The rule is a compromise I chose in
          development.
        </p>
        <p>
          Every eight ticks I sampled a three-dimensional Gaussian with standard
          deviation 0.5. I added it to one command and subtracted it from the
          other. I used the difference after clipping in (5). Both continuations
          started with the same wind, motor state, camera history and random
          number generator. Different actions could still put a different gate
          in view.
        </p>
        <p>
          For every new crossing I charged 0.2 below 15 cm of spare clearance,
          the shortfall below 32 cm up to 0.45 m, and twice the squared
          shortfall below 55 cm. I faded that last term over the final 0.25 s of
          the query. I added one for failure and subtracted 0.38 per metre of
          forward progress. After a finish I credited 4 m/s for the remaining
          time.
        </p>
        <p>
          I fitted the slope by squared error plus 0.025 times the mean squared
          component of the slope. For the actor update I froze it. Let{" "}
          <var>f</var> be the three corrections before clipping, <var>f</var>
          <sub>0</sub> the imitation network’s output and <var>u</var>
          <sub>θ</sub> the resulting command. I minimized the batch average of
        </p>
        <div className={local.formula} id="eq-6">
          <Equation
            label="Paired actor loss with the measured slope held fixed"
            latex={String.raw`\begin{aligned}
          L &= L_{\rm path} + \beta\,g_\phi^\top (u_\theta-u)\\
            &\quad + 3.6\,\|f_\theta-f_0\|_2^2,\\
          L_{\rm path} &= \tfrac17\sum_{j=0}^6 0.98^j\,\ell_j .
        \end{aligned}`}
          />
          <span>(6)</span>
        </div>
        <p>
          For each step I charged for distance from the gate center, changes in
          command, angular rates, tilt and speeds above 4.95 m/s. I subtracted
          0.55 times forward speed and faded that reward as the track aged. I
          interpolated the crossing error inside a 100 ms step, just as in (3).
          I differentiated through the interpolation and held the decision about
          which step crosses the gate fixed.
        </p>
        <p>
          I ran 16 rounds per fit. Each round added 128 flights. I fit the slope
          on the last six rounds and took six Adam steps on the actor from the
          last two, sampling 128 states at a time. I set β on the first batch to
          make the slope gradient half as large as the path gradient in
          Euclidean norm, clipping β to [0.25, 18]. I kept that rule when I
          dropped the path term.
        </p>
        <p>
          I checked the sign on {comma(q.total.signN)} pairs with an absolute
          cost difference above 0.03. Forward acceleration got{" "}
          {percent(q.signForward.value)} right. The fitted slope got{" "}
          {percent(q.sign.value)}. The measured cost itself favored the survivor
          in {q.survival.measured.correct} of the {q.survival.pairs} pairs with
          different outcomes. I counted ties as undecided.
        </p>
        <p>
          On all {comma(q.total.n)} pairs, squared error fell by{" "}
          {percent(q.forward.value)}, with a 95% interval from{" "}
          {percent(q.forward.ci[0])} to {percent(q.forward.ci[1])}. I resampled
          the five fits and 512 courses separately, keeping all the commands
          from a flight together. I broke down the errors by outcome after
          seeing Figure 4. On the {comma(q.tail.other)} pairs with the same
          failure flag, the reduction was {percent(q.tail.remaining)}.
        </p>
        <p>
          I took the idea of an action gradient at the first step from{" "}
          <a href="https://arxiv.org/html/2501.14513v1">ABPT</a> and the two
          queries from{" "}
          <a href="https://arxiv.org/pdf/2006.07314">
            zeroth-order policy gradients
          </a>
          . A finite clipped pulse can cross a gate boundary. I can’t interpret
          the result as an unbiased derivative of the race score.
        </p>
        <p>
          The forward-only estimate assumes a 0.1 s pulse at 6 m/s² per command
          unit and 0.75 s of effective travel. For the learned estimate I used
          the final slope and final policy from round 16 on all five seeds. I
          measured both before any checkpoint selection for the race table. They
          never update on these courses.
        </p>
      </ArticleDisclosure>
    </>
  );
}

const work = evidence.compute;
const workHours = (n: number) => (n / 3600).toFixed(2);
const single = work.updates;
const choices = work.selection;
const pilot = evidence.latency;
type TrainRow = { decisions: number; extra?: number; wall: number };
const repeatRows: [string, TrainRow][] = [
  ["Paired RL", single.joint],
  ["Path only", single.path],
  ["Cost only", single.event],
  ["Same start, PPO", single.clip],
  ["BPTT update", single.motion],
  ["PPO update", single.policy],
];
type Delay = { ms: number[]; ticks: number; over: number; maxGap: number };
const runtime: [string, Delay][] = [
  ["Paired RL", pilot.joint],
  ["Joint + box", pilot.boxjoint],
  ["Paired RL + preview", pilot.previewjoint],
];

export function ControlStudy() {
  return (
    <>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="How I chose which controller to fly"
      >
        <p>
          I tried two ways of spending more time on each decision. I could
          change the original planner in (3), or I could put a short version of
          it after the new policy in (6). I tested both ways on all three
          families. I kept the earlier test courses for debugging and chose
          everything below on separate validation courses.
        </p>
        <p>
          <strong>Box.</strong> If I’m already asking for 95% of the sideways
          command, adding another 35% only gets me 5%. I constrained the
          correction at each step of a 1.7 s rollout so the sum stayed in the
          command range. I kept the tilt check after the solve. I took the idea
          of enforcing limits inside the optimizer from{" "}
          <a href="https://www.roboti.us/lab/papers/TassaICRA14.pdf">
            Tassa et al.
          </a>
        </p>
        <p>
          I refitted the 16 feedback coefficients for 32 rounds. In every round
          I tried 128 pairs of opposite perturbations on matched layouts. I used{" "}
          <a href="https://arxiv.org/pdf/1804.02395">
            orthogonal search directions
          </a>{" "}
          in groups of 16. I charged for time, each clearance under 31 cm and
          the worst one under 14 cm, with smooth thresholds. A failure cost 11 s
          plus 0.55 s per gate left. This was another 8,192 starts per fit, with
          eight choices on validation.
        </p>
        <p>
          All three families kept the starting coefficients from round 18 of the
          earlier search. Eight more rounds cut my mean time from 7.494 to 7.432
          s and both versions finished all 1,920 primary validation races.
          Across all eight blocks they still tied on finishes, but the faster
          one cleared four fewer gates. The ordering I’d set in advance kept the
          slower one.
        </p>
        <p>
          <strong>Preview.</strong> I rolled out the trained controller with the
          current gate estimates. It filled in all the commands. I solved for a
          correction to those commands, sent the first and repeated the process
          at the next tick. I gave seven controllers the same settings to choose
          from and included a comparison using the exact settings chosen for
          Paired RL.
        </p>
        <p>
          I tested the timing term in (3) on 64 simulated paths with two
          crossings each. I nudged the planned commands in 12 directions and
          measured how the two crossing errors changed. Holding the arrival time
          fixed gave 35.9% relative error against central differences. Letting
          the time move gave 0.045%. Both calculations use the local dynamics
          derivatives. This checks the approximation with the identity of the
          crossing step held fixed.
        </p>
        <p>
          I saved the new policies at rounds 4, 8, 12 and 16. I also tried
          moving 60% of the way from imitation to each checkpoint in{" "}
          <a href="https://arxiv.org/pdf/2109.01903">weight space</a>. That gave
          each policy eight choices. I used one choice across all five seeds.
          Then I chose the preview settings separately for each policy.
        </p>
        <p>
          I put four options per family through a last round of validation on
          768 layouts. The original tuned planner, new policy alone, box and
          preview all went through it. I maximized gates, then finishes at 2 m/s
          with a 1.6 s blackout. I broke ties by gates and finishes on the full
          validation set, then by time on the main condition and overall. All
          twelve options still ran on the new test.
        </p>
        <p>
          I saved the choices and file hashes locally before running any of the
          new test courses. The daggers in Table II mark those choices. Bold
          marks observed column leaders.
        </p>
      </ArticleDisclosure>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="How many simulated commands did each method get?"
      >
        <p>
          I gave the PPO control the same starting imitation policy, command
          limits and inputs. PPO made four noisy visits per course. Paired RL
          flew once and ran short continuations from saved states. These are the
          actual counts for the 16 update rounds across five fits. The short
          imagined rollouts are separate from the simulator counts.
        </p>
        <table
          className={local.report + " " + local.paired}
          aria-label="Policy adaptation budgets"
        >
          <thead>
            <tr>
              <th scope="col">Update</th>
              <th scope="col">On course</th>
              <th scope="col">In branches</th>
              <th scope="col">Min</th>
            </tr>
          </thead>
          <tbody>
            {repeatRows.map(([name, r]) => (
              <tr key={name}>
                <th className={local.labelCell} scope="row">
                  {name}
                </th>
                <td>{comma(r.decisions)}</td>
                <td>{comma(r.extra ?? 0)}</td>
                <td>{(r.wall / 60).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          I also collected branches and trained the slope for the path-only
          control, then zeroed that term in the actor loss. I did the same for
          the BPTT student. For the cost-only control I computed the smooth
          gradient to set β, then dropped its contribution. All three started
          each round from their own updated policies.
        </p>
        <p>
          For PPO I used Gaussian noise with standard deviation 0.08 before
          projection, a clip of 0.2, γ = 0.99 and GAE with λ = 0.95. I stopped
          after four epochs or when the estimated KL divergence exceeded 0.02.
          PPO got the motion cost, measured crossing margins, failure and
          progress. Matching simulator calls approximately still leaves
          different update rules and compute.
        </p>
        <p>
          The new fits ran on an Intel Core i5-12500H with one thread per fit. I
          summed {workHours(work.trainingSeconds)} worker hours for imitation,
          updates and feedback optimization, and{" "}
          {workHours(work.selectionSeconds)} for validation. The four searches
          used {comma(choices.box.n)}, {comma(choices.residual.n)},{" "}
          {comma(choices.preview.n)} and {comma(choices.nominee.n)} starts for
          box, single-pass, preview and final selection respectively.
          Development runs cost extra.
        </p>
        <p>
          The new races took {workHours(work.races.elapsed)} worker hours on
          Linux CPUs across {comma(evidence.starts)} starts. I used float32 for
          every controller. For DreamerV3 I reloaded the same JAX checkpoints,
          switching from the earlier bfloat16 evaluation on the A100. I used the
          same compiled MuJoCo simulator for every row.
        </p>
      </ArticleDisclosure>
      <ArticleDisclosure
        className={styles.disclosure}
        summary="Could I make a decision every 100 ms?"
      >
        <p>
          I timed one controller at a time on my laptop. I replayed the same{" "}
          {pilot.joint.frames} observations six times and rotated the order. I
          started the clock after fitting the circles, then ran the observer and
          controller and predicted the next state. On every tick I used the
          command from the saved flight to keep the next input identical.
        </p>
        <table
          className={local.report + " " + local.paired}
          aria-label="Decision latency in milliseconds"
        >
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">
                Median<span className={local.sub}>ms</span>
              </th>
              <th scope="col">
                p99<span className={local.sub}>ms</span>
              </th>
              <th scope="col">
                ≥100 ms<span className={local.sub}>of {pilot.joint.ticks}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {runtime.map(([name, row]) => (
              <tr key={name}>
                <th scope="row" className={local.labelCell}>
                  {name}
                </th>
                <td>{row.ms[0].toFixed(2)}</td>
                <td>{row.ms[2].toFixed(2)}</td>
                <td>{row.over}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          My worst command difference between batch size 1 and 128 was{" "}
          {Math.max(...runtime.map((r) => r[1].maxGap)).toPrecision(3)} on a
          scale of −1 to 1. These timings leave out the camera, the circle fit
          and radio latency. I haven’t timed the physical drone.
        </p>
      </ArticleDisclosure>
    </>
  );
}

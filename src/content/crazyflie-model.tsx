"use client";

import { useState } from "react";
import styles from "./crazyflie.module.css";

const palette = {
  state: "var(--chart-medium)",
  gate: "var(--chart-small)",
  actor: "var(--chart-large)",
  score: "var(--mint)",
  neutral: "var(--secondary)",
};

function Box({
  x,
  y,
  w,
  h = 44,
  tone,
  title,
  line,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  tone: keyof typeof palette;
  title: string;
  line: string;
}) {
  const accent = palette[tone];
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={w}
        height={h}
        fill={accent}
        fillOpacity=".045"
        stroke={accent}
        strokeWidth="1"
      />
      <text
        x={w / 2}
        y={h / 2 - 3}
        fontSize="12.7"
        fill={accent}
        fontWeight="500"
      >
        {title}
      </text>
      <text x={w / 2} y={h / 2 + 12} fontSize="11.9">
        {line}
      </text>
    </g>
  );
}

function Heads({ id }: { id: string }) {
  return (
    <defs>
      {[palette.neutral, palette.actor].map((color, i) => (
        <marker
          key={color}
          id={id + i}
          markerWidth="7"
          markerHeight="7"
          refX="6"
          refY="3"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path d="M0 0L6 3L0 6Z" fill={color} />
        </marker>
      ))}
    </defs>
  );
}

function Wire({
  d,
  id,
  grad = false,
}: {
  d: string;
  id: string;
  grad?: boolean;
}) {
  return (
    <path
      d={d}
      strokeWidth={grad ? 1.65 : 1.25}
      fill="none"
      stroke={grad ? palette.actor : palette.neutral}
      strokeDasharray={grad ? "4 2.6" : undefined}
      markerEnd={"url(#" + id + (grad ? 1 : 0) + ")"}
    />
  );
}

function Inference({ stage }: { stage: number }) {
  const first = stage === 0,
    shared = stage >= 2,
    refit = stage >= 3,
    pace = stage === 4;
  return (
    <svg
      viewBox="0 0 322 354"
      role="img"
      aria-label={
        pace
          ? "Inference. Estimate two gates from onboard detections. Roll the actor forward for 17 steps. The pace network can change forward input before the actuator checks. Only the first command goes to the servo."
          : first
            ? "Inference. The same recurrent model processes each gate. It estimates each gate’s center, velocity and phase. A table of past forecast errors weights the targets. The actor combines these targets and its gate memories with vehicle motion. A 14-step flight prediction corrects the command before the motor servo receives it."
            : refit
              ? "I fit the size and motion of each ring using up to 28 observations. The learned gain changes the gate state supplied to the actor and 17-step forecast. I execute one command and observe again."
              : shared
                ? "The shared observer combines the histories of earlier gates. The paired actor proposes a command. I check it with a 17-step forecast and apply the first control."
                : "A recurrent gate model supplies estimates and error quantiles. The paired actor emits one command and a climb limiter projects it into range."
      }
    >
      <Heads id="inf" />
      <text x="5" y="17" textAnchor="start" fontSize="14" fontWeight="650">
        A
      </text>
      <text x="27" y="17" textAnchor="start" fontWeight="600" fontSize="13">
        Inference · one step every 100 ms
      </text>
      <text x="74" y="44">
        112 × 84 mask
      </text>
      <image
        href="/assets/writings/crazyflie/mask.png"
        x="18"
        y="50"
        width="112"
        height="84"
        style={{ imageRendering: "pixelated" }}
      />
      <Box
        x={176}
        y={50}
        w={136}
        h={50}
        title="Vehicle state"
        line="Pose, rates, motors"
        tone="state"
      />
      <Box
        x={176}
        y={125}
        w={136}
        h={43}
        title="Flight history"
        line="Passes, last command"
        tone="neutral"
      />
      <Box
        x={7}
        y={157}
        w={134}
        title="Circle fit + GRU"
        line="One state per gate"
        tone="gate"
      />
      <Box
        x={7}
        y={226}
        w={134}
        title={
          refit ? "Shared + fit" : shared ? "Shared decoder" : "Next two gates"
        }
        line={
          first
            ? "Target + memory"
            : refit
              ? "Depth, swing, gain"
              : shared
                ? "Other tracks + error"
                : "Estimate + error"
        }
        tone="gate"
      />
      <Box
        x={176}
        y={226}
        w={136}
        title="Residual actor"
        line={first ? "Frozen PPO + MLP" : "Student + correction"}
        tone="actor"
      />
      <Box
        x={176}
        y={293}
        w={136}
        title={
          first ? "14-step rollout" : shared ? "17-step rollout" : "Climb limit"
        }
        line={
          first
            ? "Aim and speed check"
            : pace
              ? "Pace and limits"
              : shared
                ? "Two plane crossings"
                : "Project command"
        }
        tone="neutral"
      />
      <Box
        x={7}
        y={293}
        w={134}
        title="Servo + MuJoCo"
        line="20 steps at 200 Hz"
        tone="state"
      />
      <Wire id="inf" d="M74 134V156" />
      <Wire id="inf" d="M74 201V225" />
      <Wire id="inf" d="M176 75H157V179H142" />
      <Wire id="inf" d="M312 75H319V196H288V225" />
      <Wire id="inf" d="M244 168V225" />
      <Wire id="inf" d="M244 208H111V225" />
      <circle cx="244" cy="208" r="2" fill={palette.neutral} />
      <Wire id="inf" d="M141 248H175" />
      <Wire id="inf" d="M244 270V292" />
      <Wire id="inf" d="M176 315H142" />
      {stage !== 1 && (
        <>
          <Wire id="inf" d="M157 248V281H202V292" />
          <circle cx="157" cy="248" r="2.1" fill={palette.neutral} />
        </>
      )}
    </svg>
  );
}

function Imagination() {
  return (
    <svg
      viewBox="0 0 322 354"
      role="img"
      aria-label="Training. In each imagined step the actor moves a rigid body. Gate motion advances independently. Projecting both into the new frame couples the dynamics. Gradients reach the actor through the predicted vehicle state."
    >
      <Heads id="roll" />
      <text x="5" y="17" textAnchor="start" fontSize="14" fontWeight="650">
        B
      </text>
      <text x="27" y="17" textAnchor="start" fontWeight="600" fontSize="13">
        Training · eight steps of 100 ms
      </text>
      <Box
        x={8}
        y={39}
        w={133}
        title="Gate estimate"
        line="GRU + oscillator"
        tone="gate"
      />
      <Box
        x={166}
        y={39}
        w={133}
        title="Vehicle state"
        line="17 variables"
        tone="state"
      />
      <Box
        x={92}
        y={103}
        w={122}
        h={40}
        title="Residual actor"
        line="One command"
        tone="actor"
      />
      <Box
        x={8}
        y={170}
        w={133}
        title="Advance gates"
        line="No new frames"
        tone="gate"
      />
      <Box
        x={166}
        y={170}
        w={133}
        title="Rigid body"
        line="Nominal dynamics"
        tone="state"
      />
      <Box
        x={53}
        y={232}
        w={202}
        h={42}
        title="Next actor input"
        line="Pose, relative gates, command"
        tone="neutral"
      />
      <Box
        x={8}
        y={293}
        w={133}
        title="Event value"
        line="Learned from passes"
        tone="score"
      />
      <Box
        x={166}
        y={293}
        w={133}
        title="Motion reward"
        line="Speed and clearance"
        tone="score"
      />
      <Wire id="roll" d="M115 83V102" />
      <Wire id="roll" d="M190 83V102" />
      <Wire id="roll" d="M34 83V169" />
      <Wire id="roll" d="M274 83V169" />
      <Wire id="roll" d="M190 143V169" />
      <text x="203" y="160" fontStyle="italic">
        u
      </text>
      <Wire id="roll" d="M75 214V231" />
      <Wire id="roll" d="M232 214V231" />
      <Wire id="roll" d="M153 232V144" />
      <text x="145" y="159" textAnchor="end" fontStyle="italic">
        t + 1
      </text>
      <Wire id="roll" d="M75 274V292" />
      <Wire id="roll" d="M232 274V292" />
      <Wire id="roll" grad d="M75 337V347H313V201H300" />
      <path
        fill="none"
        d="M232 337V347"
        stroke={palette.actor}
        strokeDasharray="4 2.6"
        strokeWidth="1.65"
      />
      <Wire id="roll" grad d="M235 170V123H215" />
    </svg>
  );
}

function PairedTraining() {
  return (
    <svg
      viewBox="0 0 322 354"
      role="img"
      aria-label="Paired training. From a saved flight state, I differentiate through a seven-step forecast. I also replay a pair of perturbed controls in MuJoCo and fit the cost difference. Both gradients update the residual."
    >
      <Heads id="pairgrad" />
      <text x="5" y="17" textAnchor="start" fontSize="14" fontWeight="650">
        B
      </text>
      <text x="27" y="17" textAnchor="start" fontWeight="600" fontSize="13">
        Training · two gradients
      </text>
      <Box
        x={58}
        y={34}
        w={206}
        h={41}
        tone="neutral"
        title="Saved flight state"
        line="Gate history, pose, motors"
      />
      <Box
        x={58}
        y={96}
        w={206}
        h={42}
        tone="actor"
        title="Student + residual"
        line="First projected command"
      />
      <Wire id="pairgrad" d="M161 75V95" />
      <Wire id="pairgrad" d="M58 54H31V164" />
      <Wire id="pairgrad" d="M161 138V251H153" />
      <Wire id="pairgrad" d="M232 138V164" />
      <text x="152" y="155" textAnchor="end" fontStyle="italic">
        u
      </text>
      <text x="242" y="155" textAnchor="start" fontStyle="italic">
        u⁺, u⁻
      </text>
      <Box
        x={15}
        y={165}
        w={137}
        tone="gate"
        title="Predicted gates"
        line="Seven steps ahead"
      />
      <Box
        x={15}
        y={229}
        w={137}
        tone="state"
        title="Flight rollout"
        line="Policy + rigid body"
      />
      <Box
        x={15}
        y={293}
        w={137}
        tone="score"
        title="Path cost"
        line="Progress, clearance"
      />
      <Box
        x={170}
        y={165}
        w={136}
        tone="state"
        title="Two MuJoCo runs"
        line="12 steps each"
      />
      <Box
        x={170}
        y={229}
        w={136}
        tone="score"
        title="Cost difference"
        line="Same initial state"
      />
      <Box
        x={170}
        y={293}
        w={136}
        tone="score"
        title="Fit action slope"
        line="Hold fixed for update"
      />
      <Wire id="pairgrad" d="M68 209V228" />
      <Wire id="pairgrad" d="M68 273V292" />
      <Wire id="pairgrad" d="M238 209V228" />
      <Wire id="pairgrad" d="M238 273V292" />
      <Wire id="pairgrad" grad d="M99 293V274" />
      <Wire id="pairgrad" grad d="M15 251H6V116H26C26 110 36 110 36 116H57" />
      <Wire id="pairgrad" grad d="M306 315H315V116H265" />
    </svg>
  );
}

function PaceTrainingNarrow() {
  return (
    <svg
      viewBox="0 0 322 354"
      role="img"
      aria-label="Pace training. From a saved decision point, simulate the original controller and a two-tick speed change for 1.6 seconds each. The difference in returns trains the selected output of the pace network."
    >
      <Heads id="speedgrad" />
      <text x="5" y="17" textAnchor="start" fontSize="14" fontWeight="650">
        C
      </text>
      <text x="27" y="17" textAnchor="start" fontWeight="600" fontSize="13">
        Training · one paired decision
      </text>
      <Box
        x={50}
        y={35}
        w={228}
        h={44}
        tone="neutral"
        title="Saved flight state"
        line="Vehicle, tracks and command"
      />
      <Box
        x={24}
        y={110}
        w={134}
        h={47}
        tone="state"
        title="Original controller"
        line="16 steps in MuJoCo"
      />
      <Box
        x={176}
        y={110}
        w={134}
        h={47}
        tone="state"
        title="Change two steps"
        line="Same policy for 14"
      />
      <Box
        x={24}
        y={199}
        w={134}
        tone="actor"
        title="Pace network"
        line="Two estimates"
      />
      <Box
        x={176}
        y={199}
        w={134}
        tone="score"
        title="Return difference"
        line="Changed − original"
      />
      <Box
        x={65}
        y={291}
        w={202}
        h={45}
        tone="score"
        title="Huber loss"
        line="Only the sign I sampled"
      />
      <Wire id="speedgrad" d="M164 79V93H91V109" />
      <Wire id="speedgrad" d="M164 93H243V109" />
      <circle cx="164" cy="93" r="2" fill={palette.neutral} />
      <Wire id="speedgrad" d="M50 57H7V215H23" />
      <Wire id="speedgrad" d="M91 157V177H212V198" />
      <Wire id="speedgrad" d="M243 157V198" />
      <Wire id="speedgrad" d="M91 243V267H125V290" />
      <Wire id="speedgrad" d="M243 243V267H209V290" />
      <Wire id="speedgrad" grad d="M65 313H13V233H23" />
    </svg>
  );
}

function PaceTraining() {
  return (
    <div className={styles.lastStep}>
      <div className={styles.vertical}>
        <PaceTrainingNarrow />
      </div>
      <svg
        className={styles.horizontal}
        viewBox="0 0 656 176"
        role="img"
        aria-label="Pace training. Simulate two 1.6 second continuations of one decision with the actor held fixed. Regress the sampled output of the pace network on their difference in return."
      >
        <Heads id="widegrad" />
        <text x="5" y="17" textAnchor="start" fontSize="14" fontWeight="650">
          C
        </text>
        <text x="27" y="17" textAnchor="start" fontWeight="600" fontSize="13">
          Training · one paired decision
        </text>
        <Box
          x={8}
          y={64}
          w={126}
          tone="neutral"
          title="Saved flight"
          line="Tracks, state, policy"
        />
        <Box
          x={160}
          y={33}
          w={152}
          tone="state"
          title="Original controller"
          line="16 steps in MuJoCo"
        />
        <Box
          x={160}
          y={104}
          w={152}
          tone="state"
          title="Change two steps"
          line="Same policy for 14"
        />
        <Box
          x={342}
          y={33}
          w={133}
          tone="score"
          title="Return difference"
          line="Changed − original"
        />
        <Box
          x={342}
          y={104}
          w={133}
          tone="actor"
          title="Pace network"
          line="Two estimates"
        />
        <Box
          x={507}
          y={67}
          w={140}
          tone="score"
          title="Huber loss"
          line="Sampled sign only"
        />
        <Wire id="widegrad" d="M134 86H147V55H159" />
        <Wire id="widegrad" d="M147 86V126H159" />
        <circle cx="147" cy="86" r="2.1" fill={palette.neutral} />
        <Wire id="widegrad" d="M71 108V161H331V126H341" />
        <Wire id="widegrad" d="M312 55H341" />
        <Wire id="widegrad" d="M312 126H326V67H341" />
        <Wire id="widegrad" d="M475 55H490V79H506" />
        <Wire id="widegrad" d="M475 126H490V99H506" />
        <Wire id="widegrad" grad d="M577 111V161H409V149" />
      </svg>
    </div>
  );
}

export function ModelFigure() {
  const [stage, setStage] = useState(4);
  return (
    <figure
      id="previous-models"
      className={styles.figure}
      aria-label="How the controller changed"
    >
      <div className={styles.heading}>
        <label htmlFor="policy-drawing">Flight controller</label>
        <select
          className={styles.condition}
          id="policy-drawing"
          value={stage}
          onChange={(e) => setStage(Number(e.target.value))}
        >
          <option value={4}>Learned pace · Table V</option>
          <option value={3}>Fitted gates · Table IV</option>
          <option value={0}>Original planner</option>
          <option value={1}>Paired RL</option>
          <option value={2}>Shared forecast</option>
        </select>
      </div>
      <div className={styles.paper}>
        <div className={styles.architecture}>
          <Inference stage={stage} />
          {stage === 0 ? <Imagination /> : <PairedTraining />}
        </div>
        {stage === 4 && <PaceTraining />}
        <div className={styles.key}>
          <span>
            <i style={{ borderColor: palette.gate }} />
            Gate model
          </span>
          <span>
            <i style={{ borderColor: palette.state }} />
            Physics
          </span>
          <span>
            <i
              className={styles.dashed}
              style={{ borderColor: palette.actor }}
            />
            {stage === 4 ? "Training gradient" : "Policy gradient"}
          </span>
        </div>
      </div>
      <figcaption aria-live="polite">
        <strong>Controller variants.</strong>{" "}
        {
          [
            "The actor plans 1.4 seconds ahead using forecasts for two gates.",
            "The actor corrects the command it learned from the planner.",
            "The planner shares gate estimates and penalizes time on the last two gates.",
            "The gate model estimates both radius and motion.",
            "The pace network adjusts forward tilt while the actor stays fixed.",
          ][stage]
        }
      </figcaption>
    </figure>
  );
}

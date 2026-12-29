"use client";

import { useEffect, useState } from "react";
import { ArticleFilm } from "./article-film";
import styles from "./arcbench.module.css";

const assets = "/assets/writings/arcbench";
const taskNames = {
  reach: "Obstacle reach", shelf: "Shelf inspection", placement: "Peg placement",
} as const;
const taskGroups = [
  { name: "Supervised path scoring", tasks: ["reach", "shelf"] },
  { name: "Supervised pose estimation", tasks: ["placement"] },
] as const;
type Task = keyof typeof taskNames;

const comparisons: Record<Task, readonly [string, string]> = {
  reach: ["Direct reach", "Learned route"],
  shelf: ["Direct reach", "Learned route"],
  placement: ["Fixed peg pose", "Predicted peg pose"],
};

function ComparisonFilm({ task }: { task: Task }) {
  return (
    <ArticleFilm
      file={assets + "/" + task}
      title={taskNames[task] + " comparison"}
      labels={comparisons[task]}
      task={task}
    />
  );
}

export function Replays() {
  const [task, setTask] = useState<Task>("reach");
  const [orbit, setOrbit] = useState(true);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("task") === "pickup") url.searchParams.set("task", "placement");
    const requested = url.searchParams.get("task");
    if (requested && Object.prototype.hasOwnProperty.call(taskNames, requested)) {
      setTask(requested as Task);
    } else if (requested) {
      url.searchParams.delete("task");
    }
    if (["#gripper-courses", "#assembly", "#pushing", "#learning", "#surface"].includes(url.hash)) {
      url.hash = "replays";
      document.getElementById("replays")?.scrollIntoView();
    }
    if (url.href !== window.location.href) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, []);
  function chooseTask(value: Task) {
    setTask(value);
    const url = new URL(window.location.href);
    url.searchParams.set("task", value);
    window.history.replaceState(window.history.state, "", url);
  }
  return (
    <figure
      className={styles.figure}
      id="replays"
      aria-label="SO-101 path simulator"
    >
      <div className={styles.simulator}>
        <div className={styles.simHeader}>
          <label className={styles.task}>
            <span>Task</span>
            <select value={task} onChange={(e) => chooseTask(e.target.value as Task)}>
              {taskGroups.map((group) => (
                <optgroup key={group.name} label={group.name}>
                  {group.tasks.map((id) => <option key={id} value={id}>{taskNames[id]}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <div
            className={styles.switches}
            role="group"
            aria-label="Simulation view"
          >
            <button
              type="button"
              aria-pressed={orbit}
              onClick={() => setOrbit(true)}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 14 5v6L8 14.5 2 11V5L8 1.5ZM2 5l6 3.5L14 5M8 8.5v6" /></svg>
              Explore in 3D
            </button>
            <button
              type="button"
              aria-pressed={!orbit}
              onClick={() => setOrbit(false)}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="3" width="13" height="10" rx="2"/><path d="m6.5 5.5 4 2.5-4 2.5z" /></svg>
              Video
            </button>
          </div>
        </div>
        <div hidden={!orbit}>
          <iframe
            key={task}
            src={assets + "/replay/viewer.html?task=" + task}
            title={taskNames[task] + " interactive 3D simulator"}
            className={styles.frame}
          />
        </div>
        {!orbit && <ComparisonFilm key={task} task={task} />}
      </div>
    </figure>
  );
}

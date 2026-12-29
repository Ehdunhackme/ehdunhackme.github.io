import Link from "next/link";
import { Directory } from "@/components/directory";
import {
  reflectionDescription,
  reflectionTitle,
} from "@/content/reflections-2026";

const categoryLabels = {
  technical: "Technical",
  reflection: "Writing",
  article: "Article",
};

function WritingCategory({
  category,
}: {
  category: keyof typeof categoryLabels;
}) {
  return (
    <span className="writing-category" data-category={category}>
      <span className="writing-category-swatch" aria-hidden="true" />
      {categoryLabels[category]}
    </span>
  );
}

export function WritingsContent() {
  return (
    <Directory
      kind="writings"
      categories={[
        { id: "technical", label: "Technical" },
        { id: "reflection", label: "Writing" },
        { id: "article", label: "Article" },
      ]}
      heading={
        <header className={"card-page-heading"}>
          {" "}
          <div>
            <h1 className={"editorial-heading"}>{"writings."}</h1>
            <p className={"page-intro"}>
              {"some reflections i've picked up along the journey."}
            </p>
          </div>{" "}
        </header>
      }
      groups={[
        {
          id: "writing-results",
          entries: [
            {
              id: "writing-crazyflie",
              category: "technical",
              searchText:
                "Teaching a Crazyflie drone to race with reinforcement learning DiffDreamer DreamerV3 PPO BPTT MPC MuJoCo drone racing robotics camera blackout world model simulation moving gates 28 Dec 2026",
              content: (
                <Link
                  className="writing-section-link"
                  href="/writings/crazyflie-racing/"
                >
                  <span className="writing-year" aria-hidden="true">
                    2026
                  </span>
                  <span className="writing-entry-content">
                    <span className="writing-section-title">
                      Teaching a Crazyflie drone to race with reinforcement learning
                    </span>
                    <span className="writing-section-description">
                      How a world model predicts where to steer and when to accelerate through eight moving gates.
                    </span>
                  </span>
                  <span className="writing-section-side">
                    <time className="writing-date" dateTime="2026-12-28">
                      <span className="writing-date-full">28 Dec 2026</span>
                      <span className="writing-date-short" aria-hidden="true">
                        12/28
                      </span>
                    </time>
                    <WritingCategory category="technical" />
                  </span>
                </Link>
              ),
            },
            {
              id: "writing-reflections-2026",
              category: "reflection",
              searchText: `${reflectionTitle} ${reflectionDescription} intelligence connections distribution ego school envy 21 Dec 2026`,
              content: (
                <Link
                  className="writing-section-link"
                  href="/writings/rather-be-dumb-in-motion/"
                >
                  <span className="writing-year" aria-hidden="true">
                    2026
                  </span>
                  <span className="writing-entry-content">
                    <span className="writing-section-title">
                      {reflectionTitle}
                    </span>
                    <span className="writing-section-description">
                      {reflectionDescription}
                    </span>
                  </span>
                  <span className="writing-section-side">
                    <time className="writing-date" dateTime="2026-12-21">
                      <span className="writing-date-full">21 Dec 2026</span>
                      <span className="writing-date-short" aria-hidden="true">
                        12/21
                      </span>
                    </time>
                    <WritingCategory category="reflection" />
                  </span>
                </Link>
              ),
            },
            {
              id: "writing-arcbench",
              category: "technical",
              searchText:
                "SO-101 supervised learning robotics MuJoCo shelf obstacle reach peg placement regression motion planning 22 Nov 2026",
              content: (
                <Link
                  className="writing-section-link"
                  href="/writings/so101-path-learning/"
                >
                  <span className="writing-year" aria-hidden="true">
                    2026
                  </span>
                  <span className="writing-entry-content">
                    <span className="writing-section-title">
                      Teaching an SO-101 arm with supervised learning
                    </span>
                    <span className="writing-section-description">
                      I trained an arm to score paths and predict where to grasp
                      a part from its silhouette.
                    </span>
                  </span>
                  <span className="writing-section-side">
                    <time className="writing-date" dateTime="2026-11-22">
                      <span className="writing-date-full">22 Nov 2026</span>
                      <span className="writing-date-short" aria-hidden="true">
                        11/22
                      </span>
                    </time>
                    <WritingCategory category="technical" />
                  </span>
                </Link>
              ),
            },
            {
              id: "writing-smollertts",
              category: "technical",
              searchText:
                "SmollerTTS a 2.81M-parameter voice in the browser English text to speech TTS small model architecture training LJSpeech HiFi-GAN ONNX CPU 19 Nov 2026",
              content: (
                <Link
                  className="writing-section-link"
                  href="/writings/smollertts/"
                >
                  <span className="writing-year" aria-hidden="true">
                    2026
                  </span>
                  <span className="writing-entry-content">
                    <span className="writing-section-title">
                      SmollerTTS, a 2.81M-parameter English TTS model
                    </span>
                    <span className="writing-section-description">
                      Building a small English TTS model, from the training
                      recipe to browser audio and the results so far.
                    </span>
                  </span>
                  <span className="writing-section-side">
                    <time className="writing-date" dateTime="2026-11-19">
                      <span className="writing-date-full">19 Nov 2026</span>
                      <span className="writing-date-short" aria-hidden="true">
                        11/19
                      </span>
                    </time>
                    <WritingCategory category="technical" />
                  </span>
                </Link>
              ),
            },
            {
              id: "writing-midterms-2026",
              category: "technical",
              searchText:
                "Modelling the 2026 US Midterm Elections House Senate polling elections statistics benchmark 13 models poll baseline blend all 50 states historical validation uncertainty 8 Nov 2026",
              content: (
                <Link
                  className="writing-section-link"
                  href="/writings/2026-us-midterm-election-model/"
                >
                  <span className="writing-year" aria-hidden="true">
                    2026
                  </span>
                  <span className="writing-entry-content">
                    <span className="writing-section-title">
                      Modelling the 2026 US Midterm Elections
                    </span>
                    <span className="writing-section-description">
                      Comparing 13 models on past elections, then estimating all
                      435 House districts and 35 Senate contests.
                    </span>
                  </span>
                  <span className="writing-section-side">
                    <time className="writing-date" dateTime="2026-11-08">
                      <span className="writing-date-full">8 Nov 2026</span>
                      <span className="writing-date-short" aria-hidden="true">
                        11/08
                      </span>
                    </time>
                    <WritingCategory category="technical" />
                  </span>
                </Link>
              ),
            },
            {
              id: "writing-0",
              category: "article",
              searchText:
                "My opinionated guide to starting research early An opinionated guide for high schoolers in Malaysia who want to work on cool research projects early. 19 Sep 2026 ↗︎",
              content: (
                <Link
                  className={"writing-section-link"}
                  href={
                    "/writings/my-opinionated-guide-to-starting-research-early/"
                  }
                >
                  {" "}
                  <span className="writing-year" aria-hidden="true">
                    2026
                  </span>
                  <span className="writing-entry-content">
                    {" "}
                    <span className={"writing-section-title"}>
                      {"My opinionated guide to starting research early"}
                    </span>{" "}
                    <span className={"writing-section-description"}>
                      {
                        "An opinionated guide for high schoolers in Malaysia who want to work on cool research projects early."
                      }
                    </span>{" "}
                  </span>{" "}
                  <span className={"writing-section-side"}>
                    {" "}
                    <time className={"writing-date"} dateTime={"2026-09-19"}>
                      <span className="writing-date-full">19 Sep 2026</span>
                      <span className="writing-date-short" aria-hidden="true">
                        09/19
                      </span>
                    </time>{" "}
                    <WritingCategory category="article" />
                  </span>{" "}
                </Link>
              ),
            },
          ],
        },
      ]}
    />
  );
}

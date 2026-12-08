// Keep these off the project board until the work is ready to publish.
export const ongoingProjectDrafts = [
  {
    id: "asteroid-detection",
    searchText:
      "Ongoing Identification of Faint Near-Earth Asteroid Streak Candidates Using a Three-Channel Deep-Learning Pipeline. Shanghai Jiao Tong University · University of Maryland Drafting for journal submission Advised by Dr. Quanzhi Ye & Yiyang Guo ",
    className: "paper-showcase paper-showcase--text",
    content: (
      <article className={"paper-row"}>
        <div className={"paper-info"}>
          <strong>
            {
              "Identification of Faint Near-Earth Asteroid Streak Candidates Using a Three-Channel Deep-Learning Pipeline."
            }
          </strong>
          <div className="paper-meta">
            <time className={"paper-date"}>{"Ongoing"}</time>
            <em>{"Drafting for journal submission"}</em>
          </div>

          <span className={"project-affiliation"}>
            <img
              className={"logo-sjtu"}
              src={"/assets/logos/sjtu-square.webp"}
              alt={""}
              loading="lazy"
              width={16}
              height={16}
            />
            <img
              className={"logo-maryland"}
              src={"/assets/logos/maryland-square.webp"}
              alt={""}
              loading="lazy"
              width={16}
              height={16}
            />
            {"Shanghai Jiao Tong University & University of Maryland"}
          </span>

          <span className={"coauthors"}>
            {"Advised by Dr. Quanzhi Ye & Yiyang Guo"}
          </span>
        </div>
      </article>
    ),
  },
  {
    id: "comet-classification",
    searchText:
      "Ongoing Feature-Based Comet Classification Pipeline for Zwicky Transient Facility (ZTF) Alert Image Streams. University of Maryland, Department of Astronomy Advised by Dr. Quanzhi Ye ",
    className: "paper-showcase paper-showcase--text",
    content: (
      <article className={"paper-row"}>
        <div className={"paper-info"}>
          <strong>
            {
              "Feature-Based Comet Classification Pipeline for Zwicky Transient Facility (ZTF) Alert Image Streams."
            }
          </strong>
          <div className="paper-meta">
            <time className={"paper-date"}>{"Ongoing"}</time>
          </div>

          <span className={"project-affiliation"}>
            <img
              className={"logo-maryland"}
              src={"/assets/logos/maryland-square.webp"}
              alt={""}
              loading="lazy"
              width={16}
              height={16}
            />
            {"University of Maryland, Department of Astronomy"}
          </span>
          <span className={"coauthors"}>{"Advised by Dr. Quanzhi Ye"}</span>
        </div>
      </article>
    ),
  },
];

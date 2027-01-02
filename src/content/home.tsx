import Link from "next/link";
import { LegacyHomeAnchors } from "@/components/legacy-home-anchors";
export function HomeContent() {
  return (
    <main className="profile home-profile">
      <LegacyHomeAnchors />

      <>
        {" "}
        <section
          className={"home-introduction about"}
          id={"about"}
          aria-label={"Introduction"}
        >
          {" "}
          <h1 className="intro-greeting" id="profile-title">
            hi! i’m dun li.
          </h1>{" "}
          <p>my life goal is to push the frontier of intelligence.</p>
          <p className="intro-current">
            {
              "right now, i'm an r&d engineer building video diffusion infra at "
            }
            <a
              className={"about-org"}
              href={"https://www.trychert.com/"}
              target={"_blank"}
              rel={"noopener"}
            >
              <img
                src={"/assets/logos/chert-square.webp"}
                width={"16"}
                height={"16"}
                alt={""}
                loading="lazy"
              />
              {"chert (yc p26)"}
            </a>
            {", working on robotics research at "}
            <a
              className={"about-org"}
              href={"https://www.csail.mit.edu/"}
              target={"_blank"}
              rel={"noopener"}
            >
              <img
                className="logo-csail"
                src={"/assets/logos/csail.webp"}
                alt={""}
                loading="lazy"
                width={28}
                height={16}
              />
              {"mit csail"}
            </a>
            {", and wam interp at "}
            <a
              className={"about-org"}
              href={"https://eleuther.ai/soar/"}
              target={"_blank"}
              rel={"noopener"}
            >
              <img
                className={"logo-eleutherai"}
                src={"/assets/logos/eleutherai-square.webp"}
                alt={""}
                loading="lazy"
                width={16}
                height={16}
              />
              {"eleutherai"}
            </a>
            {"."}
          </p>{" "}
          <p>
            {"my "}
            <Link href="/about/#more-about-me" className="journey-link">
              {"journey"}
            </Link>
            {
              " began at 10 with hacking games and jailbreaking phones. i'm currently working in physical ai & post-training optimisation, with "
            }
            <Link href={"/projects/"}>{"publications"}</Link>
            {" at neurips, aacl, and eacl."}
          </p>{" "}
          <p className={"intro-highlights-lead"}>{"previously, i:"}</p>{" "}
          <ul className={"intro-highlights"}>
            {" "}
            <li>
              {"did research at "}
              <a
                className={"about-org"}
                href={"https://www.tsinghua.edu.cn/en/"}
                target={"_blank"}
                rel={"noopener"}
              >
                <img
                  src={"/assets/logos/tsinghua-square.webp"}
                  alt={""}
                  loading="lazy"
                  width={16}
                  height={16}
                />
                {"tsinghua"}
              </a>
              {", "}
              <a
                className={"about-org"}
                href={"https://en.sjtu.edu.cn/"}
                target={"_blank"}
                rel={"noopener"}
              >
                <img
                  className={"logo-sjtu"}
                  src={"/assets/logos/sjtu-square.webp"}
                  alt={""}
                  loading="lazy"
                  width={16}
                  height={16}
                />
                {"shanghai jiao tong uni."}
              </a>
              {", "}
              <a
                className={"about-org"}
                href={"https://universetbd.org/"}
                target={"_blank"}
                rel={"noopener"}
              >
                <img
                  src={"/assets/logos/universetbd-square.webp"}
                  alt={""}
                  loading="lazy"
                  width={16}
                  height={16}
                />
                {"universetbd"}
              </a>
              {", "}
              <a
                className={"about-org"}
                href={"https://www.umd.edu/"}
                target={"_blank"}
                rel={"noopener"}
              >
                <img
                  className={"logo-maryland"}
                  src={"/assets/logos/maryland-square.webp"}
                  alt={""}
                  loading="lazy"
                  width={16}
                  height={16}
                />
                {"uni. of maryland"}
              </a>
              {", "}
              <a
                className={"about-org"}
                href={"https://metacreation.net/"}
                target={"_blank"}
                rel={"noopener"}
              >
                <img
                  className={"logo-metacreation"}
                  src={"/assets/logos/metacreation-square.webp"}
                  alt={""}
                  loading="lazy"
                  width={16}
                  height={16}
                />
                {"metacreation lab"}
              </a>
              {", and "}
              <a
                className={"about-org"}
                href={"https://seacrowd.github.io/"}
                target={"_blank"}
                rel={"noopener"}
              >
                <img
                  src={"/assets/logos/seacrowd-square.webp"}
                  alt={""}
                  loading="lazy"
                  width={16}
                  height={16}
                />
                {"seacrowd"}
              </a>
              {"."}
            </li>{" "}
            <li>
              {"represented malaysia at the "}
              <a
                href={"https://ioaastrophysics.org/"}
                target={"_blank"}
                rel={"noopener"}
              >
                {"intl. olympiad of astronomy & astrophysics (ioaa)"}
              </a>
              {" and "}
              <a
                href={"http://www.issp.ac.ru/iao/2025/"}
                target={"_blank"}
                rel={"noopener"}
              >
                {"intl. astronomy olympiad (iao)"}
              </a>
              {"."}
            </li>{" "}
            <li>
              {"founded malaysia's first "}
              <a
                href={"https://myssp.myresearchguide.org/"}
                target={"_blank"}
                rel={"noopener"}
              >
                {"science research program"}
              </a>
              {" and "}
              <a
                href={"https://myresearchguide.org/"}
                target={"_blank"}
                rel={"noopener"}
              >
                {"nonprofit"}
              </a>
              {
                " (backed by 40+ researchers) to make research opportunities more accessible."
              }
            </li>{" "}
            <li>
              {
                "was a semi-pro apex legends player in 2022, peaked in the top 200 on na server."
              }
            </li>{" "}
          </ul>{" "}
        </section>{" "}
      </>

      <nav className={"social-links"} aria-label={"External links"}>
        {" "}
        <a href={"mailto:dunlinmy88@gmail.com"}>{"email"}</a>{" "}
        <a
          href={
            "https://docs.google.com/document/d/1GGPG1R-ieZixVmeLvklmSXJkOLpN7ZH7Nxp0hMCjDuc/edit?usp=sharing"
          }
          target={"_blank"}
          rel={"noopener"}
        >
          {"resume"}
        </a>{" "}
        <a
          href={"https://www.linkedin.com/in/dun-li-chan-6b3095269/"}
          target={"_blank"}
          rel={"noopener"}
        >
          {"linkedin"}
        </a>{" "}
        <a
          href={"https://github.com/ehdunhackme"}
          target={"_blank"}
          rel={"noopener"}
        >
          {"github"}
        </a>{" "}
        <a
          href={"https://scholar.google.com/citations?user=UOYqiG4AAAAJ"}
          target={"_blank"}
          rel={"noopener"}
        >
          {"google scholar"}
        </a>{" "}
        <a
          href={"https://x.com/dunlichan"}
          target={"_blank"}
          rel={"noopener"}
          aria-label={"X profile"}
        >
          {"x"}
        </a>{" "}
        <a
          href={"https://calendly.com/dunlinmy88/30min"}
          target={"_blank"}
          rel={"noopener"}
        >
          {"book a call"}
        </a>{" "}
      </nav>
    </main>
  );
}

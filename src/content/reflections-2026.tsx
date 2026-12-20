import Link from "next/link";

export const reflectionTitle = "Reflections from 2026";
export const reflectionDescription =
  "nine reflections from 2026 on ambition, agency, rejection, and the people around you.";

export function Reflections2026Content() {
  return (
    <main className="page writing-page">
      <article className="page-shell writing-post-shell writing-content">
        <header className="card-page-heading card-post-heading">
          <div>
            <h1>{reflectionTitle}</h1>
            <time className="writing-post-date" dateTime="2026-12-21">
              21 dec 2026
            </time>
          </div>
        </header>

        <p>some reflections i had from this year:</p>
        <ul>
          <li>
            intelligence was never a bottleneck in this big 26 anymore; your
            connections and distribution are
          </li>
          <li>don't be an ego bum, be down to earth</li>
          <li>
            some people you once admired for their ambition will fall off over
            time. some might even turn around and backstab you
          </li>
          <li>rather be dumb in motion than genius in static</li>
          <li>
            schools are basically useless if you have high agency, you can do
            95% of stuff via the internet
          </li>
          <li>
            treat rejections as data points. learn what went wrong and stop
            repeating the same mistakes
          </li>
          <li>
            envy doesn't help, instead learn from people who are better than you
          </li>
          <li>
            spend more time around people who make you reconsider what you're
            capable of and cut off unnecessary socials
          </li>
          <li>to outperform, you have to do more than what's expected of you</li>
        </ul>

        <nav className="page-links">
          <Link href="/writings/">all writings</Link>
          <Link href="/">home</Link>
        </nav>
      </article>
    </main>
  );
}

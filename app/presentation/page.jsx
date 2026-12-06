import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { chapters } from "./content";

export default function Presentation() {
  return (
    <>
      <header className="presentation-cover">
        <div>
          <p className="chapter-label">Folio Registry / Project review</p>
          <h1>Inside the<br />student registry<span>.</span></h1>
          <p className="presentation-lead">One student record connects enrolment, fees, coursework and results. Follow the decisions behind it.</p>
          <Link className="start-review" href="/presentation/rules">Start presentation <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        <figure className="release-example">
          <figcaption>Noor Ali / Typography critique</figcaption>
          <div><span>Student sees</span><strong>65</strong><span>Published · Merit</span></div>
          <div><span>Staff see</span><strong>72</strong><span>Draft · Distinction</span></div>
          <p>In the default demo, staff have corrected Noor’s mark. She sees the correction when they publish again.</p>
        </figure>
      </header>
      <section className="chapter-index" aria-labelledby="contents-title">
        <h2 id="contents-title">Contents</h2>
        {chapters.map((chapter, index) => (
          <Link href={'/presentation/' + chapter.slug} key={chapter.slug}>
            <span className="chapter-number">0{index + 1}</span><h3>{chapter.title}</h3>
            <p>{chapter.summary}</p><ArrowRight size={21} aria-hidden="true" />
          </Link>
        ))}
      </section>
    </>
  );
}

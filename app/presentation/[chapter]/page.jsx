import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { boundaries, chapters, process as developmentSteps, rules } from "../content";
import { Schema } from "../schema";

export const dynamicParams = false;
export const generateStaticParams = () => chapters.map(({ slug }) => ({ chapter: slug }));

export async function generateMetadata({ params }) {
  const { chapter } = await params;
  return { title: chapters.find(({ slug }) => slug === chapter)?.title };
}

function BusinessRules() {
  return rules.map(({ title, rows }) => (
    <section className="chapter-section" key={title}>
      <h2>{title}</h2>
      <dl className="decision-list">{rows.map(([scenario, result]) => (
        <div key={scenario}><dt>{scenario}</dt><dd>{result}</dd></div>
      ))}</dl>
    </section>
  ));
}

function Scope() {
  return (
    <div className="scope-grid">{boundaries.map(([title, supported, outside]) => (
      <section className="chapter-section" key={title}>
        <h2>{title}</h2>
        <dl><dt>In the registry</dt><dd>{supported}</dd><dt>Out of scope</dt><dd>{outside}</dd></dl>
      </section>
    ))}</div>
  );
}

function AiWorkflow() {
  return (
    <ol className="workflow">{developmentSteps.map(([title, method, evidence], index) => (
      <li key={title}>
        <span className="step-index" aria-hidden="true">0{index + 1}</span>
        <div><h2>{title}</h2><p>{method}</p><p className="step-evidence"><strong>In the app</strong> {evidence}</p></div>
      </li>
    ))}</ol>
  );
}

const contents = { rules: BusinessRules, scope: Scope, schema: Schema, ai: AiWorkflow };

export default async function ChapterPage({ params }) {
  const { chapter } = await params;
  const index = chapters.findIndex(({ slug }) => slug === chapter);
  if (index === -1) notFound();
  const current = chapters[index], previous = chapters[index - 1], next = chapters[index + 1];
  const Content = contents[chapter];
  return (
    <div className="chapter-layout">
      <nav className="chapter-nav" aria-label="Presentation chapters">
        <Link href="/presentation"><ArrowLeft size={15} aria-hidden="true" /> Contents</Link>
        {chapters.map(({ slug, title }, i) => (
          <Link key={slug} href={'/presentation/' + slug} aria-current={slug === chapter ? "page" : undefined}>
            <span>0{i + 1}</span>{title}
          </Link>
        ))}
      </nav>
      <article className="chapter-body">
        <header className="chapter-head">
          <p className="chapter-label">Chapter 0{index + 1} / 0{chapters.length}</p>
          <h1>{current.title}</h1><p className="presentation-lead">{current.summary}</p>
        </header>
        <Content />
        <nav className="chapter-footer" aria-label="Previous and next chapter">
          <Link href={previous ? '/presentation/' + previous.slug : '/presentation'}><ArrowLeft size={16} aria-hidden="true" />{previous?.title || "Contents"}</Link>
          <Link href={next ? '/presentation/' + next.slug : '/presentation'}>{next?.title || "Back to contents"}<ArrowRight size={16} aria-hidden="true" /></Link>
        </nav>
      </article>
    </div>
  );
}

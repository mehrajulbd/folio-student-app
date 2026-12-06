"use client";
export default function ErrorView({ reset }) {
  return (
    <main className="content flow">
      <h1>Workspace unavailable</h1>
      <p>We could not load this page. Check the connection and try again.</p>
      <button className="button secondary" onClick={() => reset()}>
        Try again
      </button>
    </main>
  );
}

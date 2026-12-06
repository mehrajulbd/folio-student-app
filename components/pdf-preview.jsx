"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";

export function PdfPreview({ data }) {
  const canvas = useRef(null);
  const [pdf, setPdf] = useState(null);
  const [number, setNumber] = useState(1);
  const [text, setText] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let task;
    async function open() {
      const { getDocument, GlobalWorkerOptions } =
        await import("pdfjs-dist/build/pdf.mjs");
      if (!active) return;
      GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).href;
      task = getDocument({
        data: data.slice(0),
        isEvalSupported: false,
        useSystemFonts: true,
      });
      const document = await task.promise;
      if (active) setPdf(document);
    }
    open().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
      task?.destroy();
    };
  }, [data]);

  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let render;
    async function draw() {
      const page = await pdf.getPage(number);
      if (!active) return;
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(1600 / size.width, 2400 / size.height),
      });
      const element = canvas.current;
      element.width = Math.ceil(viewport.width);
      element.height = Math.ceil(viewport.height);
      render = page.render({ canvas: element, viewport });
      await render.promise;
      const content = await page.getTextContent();
      if (active) setText(content.items.map((item) => item.str).join(" "));
    }
    draw().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
      render?.cancel();
    };
  }, [pdf, number]);

  if (error) return <p role="alert">This PDF could not be previewed.</p>;
  if (!pdf) return <p role="status">Loading PDF…</p>;
  return (
    <div className="pdf-preview">
      {pdf.numPages > 1 && (
        <nav aria-label="PDF pages">
          <Button
            type="button"
            variant="secondary"
            disabled={number === 1}
            onClick={() => setNumber(number - 1)}
          >
            Previous
          </Button>
          <span aria-live="polite">
            Page {number} of {pdf.numPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            disabled={number === pdf.numPages}
            onClick={() => setNumber(number + 1)}
          >
            Next
          </Button>
        </nav>
      )}
      <canvas ref={canvas} aria-label={"PDF page " + number} />
      <p className="sr-only">{text}</p>
    </div>
  );
}

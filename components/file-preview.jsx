"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Eye, X } from "lucide-react";
import { Button } from "./ui/button";
import { PdfPreview } from "./pdf-preview";

async function wordPreview(blob) {
  const [{ default: mammoth }, { unzipSync }] = await Promise.all([
    import("mammoth/mammoth.browser.min.js"),
    import("fflate"),
  ]);
  const arrayBuffer = await blob.arrayBuffer();
  let expanded = 0;
  unzipSync(new Uint8Array(arrayBuffer), {
    filter(entry) {
      expanded += entry.originalSize;
      if (expanded > 48 * 1024 * 1024)
        throw Error("This document is too large to preview.");
      return false;
    },
  });
  const { value } = await mammoth.convertToHtml({ arrayBuffer });
  const template = document.createElement("template");
  template.innerHTML = value;
  for (const link of template.content.querySelectorAll("a[href]"))
    link.removeAttribute("href");
  return `<!doctype html><html><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>body{max-width:72ch;margin:0 auto;padding:1.5rem;font:1rem/1.55 Georgia,serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:.4em}</style>
    </head><body>${template.innerHTML}</body></html>`;
}

function PreviewContent({ file, href, filename }) {
  const [content, setContent] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      let blob = file;
      if (!blob) {
        const response = await fetch(href, { signal: controller.signal });
        if (!response.ok) throw Error("This file is unavailable.");
        blob = await response.blob();
      }
      let result;
      if (blob.size > 3 * 1024 * 1024)
        throw Error("This file is too large to preview.");
      const extension = filename.toLowerCase().split(".").pop();
      if (extension === "pdf") {
        result = { pdf: await blob.arrayBuffer() };
      } else if (extension === "docx") {
        result = { html: await wordPreview(blob) };
      } else if (extension === "csv") {
        result = { csv: await blob.text() };
      } else {
        throw Error("This file type has no preview.");
      }
      if (!controller.signal.aborted) setContent(result);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setContent({ error: true });
    });
    return () => controller.abort();
  }, [file, href, filename]);

  if (!content) return <p role="status">Loading preview…</p>;
  if (content.error)
    return <p role="alert">This file could not be previewed.</p>;
  if (content.pdf) return <PdfPreview data={content.pdf} />;
  if (content.html)
    return <iframe title={filename} sandbox="" srcDoc={content.html} />;
  return (
    <pre className="csv-preview">{content.csv || "This CSV is empty."}</pre>
  );
}

export function FilePreview({ file, href, filename = file?.name }) {
  const dialog = useRef(null);
  const title = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="preview-trigger"
        aria-label={"Preview " + filename}
        onClick={() => {
          dialog.current.showModal();
          setOpen(true);
        }}
      >
        <Eye size={16} aria-hidden="true" /> Preview
      </button>
      <dialog
        ref={dialog}
        className="file-preview"
        aria-labelledby={title}
        onClose={() => setOpen(false)}
      >
        <header>
          <h2 id={title}>{filename}</h2>
          <Button
            type="button"
            variant="quiet"
            aria-label="Close preview"
            onClick={() => dialog.current.close()}
          >
            <X size={20} aria-hidden="true" />
          </Button>
        </header>
        <div className="preview-body">
          {open && (
            <PreviewContent file={file} href={href} filename={filename} />
          )}
        </div>
        {href && (
          <footer>
            <a href={href} download>
              Download original
            </a>
          </footer>
        )}
      </dialog>
    </>
  );
}

export function SubmissionFile({ id, filename, revision }) {
  const href = "/api/files/" + id;
  return (
    <div className="submission-file">
      <a href={href} download>
        {filename}
      </a>
      <FilePreview key={revision} href={href} filename={filename} />
    </div>
  );
}

export function CourseworkInput() {
  const [file, setFile] = useState(null);
  return (
    <>
      <label>
        Coursework file (PDF or DOCX, up to 3 MB)
        <input
          name="file"
          type="file"
          accept=".pdf,.docx"
          required
          onChange={(event) => setFile(event.target.files[0] ?? null)}
        />
      </label>
      {file && <FilePreview file={file} />}
    </>
  );
}

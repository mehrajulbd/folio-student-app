"use client";
import { Fragment, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Pagination } from "./pagination";
import { slicePage } from "@/lib/pagination.mjs";
import { Button } from "./ui/button";
import { FilePreview } from "./file-preview";
export async function send(action, data) {
  const r = await fetch("/api/actions/" + action, {
    method: "POST",
    body: data,
  });
  let result;
  try {
    result = await r.json();
  } catch {
    throw Error(
      r.status === 413
        ? "The file is too large."
        : "The server could not respond. Please retry.",
    );
  }
  if (!r.ok) throw Error(result.error);
  return result;
}
export function Form({
  action,
  children,
  submit = "Save",
  submitTitle,
  variant = "primary",
  reset = false,
  className = "",
  redirectTo,
  openReceipt = false,
  refresh = true,
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [resetCount, setResetCount] = useState(0),
    [notice, setNotice] = useState(null);
  async function run(e) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    setBusy(true);
    setNotice(null);
    try {
      const result = await send(action, new FormData(form));
      if (openReceipt && result.receiptId) {
        window.location.replace("/desk/fees/receipts/" + result.receiptId);
        return;
      }
      if (result.go || redirectTo) {
        if (redirectTo) router.refresh();
        window.location.assign(result.go || redirectTo);
        return;
      }
      if (reset) {
        form.reset();
        setResetCount((n) => n + 1);
      }
      setNotice({ text: result.message || "Changes saved." });
      if (refresh) router.refresh();
    } catch (e) {
      setNotice({ error: true, text: e.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={run} className={"action-form " + className}>
      <Fragment key={resetCount}>{children}</Fragment>
      <Button type="submit" variant={variant} disabled={busy} title={submitTitle}>
        {busy ? (
          <>
            <LoaderCircle size={16} className="spin" />
            <span>{action === "login"
              ? "Signing in…"
              : action === "logout"
                ? "Signing out…"
                : "Saving…"}</span>
          </>
        ) : (
          submit
        )}
      </Button>
      {notice && (
        <p
          className={"feedback " + (notice.error ? "failure" : "")}
          role={notice.error ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}
    </form>
  );
}
export function LoginForm({ accounts, password }) {
  const passwordId = useId();
  const [visible, setVisible] = useState(false);
  const VisibilityIcon = visible ? EyeOff : Eye;
  const form = useRef(null),
    [selected, choose] = useState("");
  return (
    <div ref={form} onChange={() => choose("")}>
      <Form
        action="login"
        submit={
          <>
            Sign in <ArrowRight size={17} />
          </>
        }
      >
        <label>
          Email address
          <input
            type="email"
            name="email"
            required
            autoComplete="username"
            placeholder="you@institution.edu"
          />
        </label>
        <div className="password-field">
          <label htmlFor={passwordId}>Password</label>
          <div>
            <input
              id={passwordId}
              type={visible ? "text" : "password"}
              name="password"
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              aria-label="Show password"
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              <VisibilityIcon size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </Form>
      <p className="password-help">
        Forgot your student password? Ask registry staff or an administrator to
        reset it.
      </p>
      {accounts.length > 0 && (
        <section className="quick">
          <h2>Demo accounts</h2>
          <p>Select an account to fill in its credentials.</p>
          <div className="presets">
            {accounts.map((a) => (
              <button
                type="button"
                key={a.email}
                aria-pressed={selected === a.email}
                onClick={() => {
                  form.current.querySelector("[name=email]").value = a.email;
                  form.current.querySelector("[name=password]").value =
                    password;
                  setVisible(false);
                  choose(a.email);
                  form.current.querySelector("button[type=submit]")?.focus();
                }}
              >
                {a.role !== "STUDENT" ? a.name : "Student · " + a.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
function ImportPreview({ result }) {
  const [page, setPage] = useState(1);
  const preview = slicePage([...result.errors, ...result.changes], page);
  return (
    <>
      {preview.rows.map((v, i) =>
        typeof v === "string" ? (
          <p key={i}>{v}</p>
        ) : (
          <p key={i}>
            {v.name} · {v.before ?? "Ungraded"} → {v.grade}
          </p>
        ),
      )}
      <Pagination info={preview.info} onPage={setPage} label="Import preview" />
    </>
  );
}
export function ImportForm({ id }) {
  const [selectedFile, setSelectedFile] = useState(null),
    [result, setResult] = useState(null),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false),
    router = useRouter();
  async function run(mode) {
    setBusy(true);
    setIssue("");
    try {
      const data = new FormData();
      Object.entries({
        file: selectedFile,
        mode,
        assessmentId: id,
        preview: JSON.stringify(result?.changes ?? []),
      }).forEach(([k, v]) => data.set(k, v));
      const r = await send("importGrades", data);
      setResult({ ...r, done: mode === "confirm" });
      if (mode === "confirm") router.refresh();
    } catch (e) {
      setIssue(e.message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flow">
      <label>
        Completed CSV or XLSX
        <input
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={busy}
          onChange={(e) => {
            const file = e.currentTarget.files[0];
            setResult(null);
            setIssue("");
            setSelectedFile(null);
            if (!file) return;
            if (file.size > 256000 || !/\.(csv|xlsx)$/i.test(file.name)) {
              setIssue("Choose a CSV or XLSX file up to 256 KB.");
              return;
            }
            setSelectedFile(file);
          }}
        />
      </label>
      {selectedFile && /\.csv$/i.test(selectedFile.name) && (
        <FilePreview file={selectedFile} />
      )}
      <Button
        variant="secondary"
        disabled={!selectedFile || busy}
        onClick={() => run("preview")}
      >
        Preview import
      </Button>
      {issue && <p role="alert">{issue}</p>}
      {result && (
        <div className="feedback" aria-live="polite">
          <ImportPreview result={result} />
          <p>
            {result.done
              ? result.message
              : result.changes.length + " changed grades"}
          </p>
          {!result.done &&
            !result.errors.length &&
            result.changes.length > 0 && (
              <Button disabled={busy} onClick={() => run("confirm")}>
                Confirm import
              </Button>
            )}
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { DataViewControls, ScrollableLedger } from "./data-views";
import { ArrowLeft, ChevronRight, Files } from "lucide-react";
export function Brand({ markOnly = false }) {
  return (
    <span className="brand">
      <span className="mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {!markOnly && (
        <>
          Folio<span className="brand-thin">Registry</span>
        </>
      )}
    </span>
  );
}
export function Head({ title, sub, action }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </header>
  );
}
export function Section({ title, detail, children }) {
  return (
    <section className="section">
      <header>
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
      </header>
      {children}
    </section>
  );
}
export function Fold({ title, children, open = false }) {
  return (
    <details open={open || undefined} className="fold">
      <summary>
        {title}
        <ChevronRight size={17} />
      </summary>
      <div>{children}</div>
    </details>
  );
}
export function Field({ label, ...p }) {
  return (
    <label>
      {label}
      <input required {...p} />
    </label>
  );
}
export function Select({
  label,
  name,
  options,
  value,
  onChange,
  placeholder,
  disabled,
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        name={name}
        {...(onChange ? { value, onChange } : { defaultValue: value })}
        disabled={disabled}
        required
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Hidden({ name, value }) {
  return <input type="hidden" name={name} value={value} />;
}
export function Empty({ children }) {
  return (
    <p className="empty">
      <Files size={19} aria-hidden="true" />
      {children}
    </p>
  );
}
export function Tag({ children, active }) {
  return <span className={"tag" + (active ? " active" : "")}>{children}</span>;
}
export function Ledger({ headers, rows, empty = "No matching records." }) {
  return rows.length ? (
    <>
      <DataViewControls />
      <ScrollableLedger label={headers.join(", ") + " table"}>
        <table className="ledger">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j} data-label={headers[j]}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollableLedger>
    </>
  ) : (
    <Empty>{empty}</Empty>
  );
}
export function Back({ href, children }) {
  return (
    <Link className="back" href={href}>
      <ArrowLeft size={15} aria-hidden="true" />
      {children}
    </Link>
  );
}

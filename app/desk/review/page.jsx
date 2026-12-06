import { Pagination } from "@/components/pagination";
import { queryPage } from "@/lib/pagination.mjs";
import Link from "next/link";
import { guard } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { config, person } from "@/lib/views.mjs";
import { money } from "@/lib/rules.mjs";
import {
  Head,
  Empty,
  Section,
  Hidden,
  Field,
  Select,
  Fold,
} from "@/components/ui";
import { Form } from "@/components/forms";
import { SectionTabs } from "@/components/section-tabs";
export const metadata = { title: "Reconciliation" };

export default async function Review({ searchParams }) {
  const u = await guard(),
    c = await config(),
    p = await searchParams;
  const lists = await Promise.all(
    [false, true].map((resolved) =>
      queryPage(
        db.review,
        {
          where: { studentId: Number(p.student) || undefined, resolved },
          include: { student: { include: { account: person } } },
          orderBy: { id: "desc" },
        },
        resolved ? p.history : p.open,
      ),
    ),
  );
  return (
    <>
      <Head
        title="Reconciliation"
        sub="Review programme transfers, refund requests and fee adjustments."
      />
      {p.student && <Link href="/desk/review">Show all students</Link>}
      <SectionTabs
        label="Reconciliation cases"
        tabs={["Open cases", "Decision history"]}
      >
        {lists.map(({ rows, info }, index) => {
          const resolved = index === 1;
          return (
            <Section
              key={String(resolved)}
              title={resolved ? "Decision history" : "Open cases"}
            >
              {rows.length === 0 && (
                <Empty>
                  {resolved
                    ? "No decisions recorded."
                    : "No cases awaiting review."}
                </Empty>
              )}
              {rows.map((r) => (
                <article className="case" key={r.id}>
                  <div>
                    <span className="tag">{r.kind}</span>
                    <h3>
                      <Link href={"/desk/students/" + r.studentId + "#fees"}>
                        {r.student.account.name}
                      </Link>
                    </h3>
                    <p>{r.detail}</p>
                    <p>
                      {r.kind === "Transfer"
                        ? "Proposed fee difference"
                        : "Amount"}{" "}
                      · <b>{money(r.amount, c.currency)}</b>
                    </p>
                    <small>Requested by {r.author}</small>
                  </div>
                  {resolved ? (
                    <p>
                      {r.decision} · {r.reviewer}
                    </p>
                  ) : u.role === "ADMIN" || r.kind === "Transfer" ? (
                    <Fold title="Review case">
                      <Form
                        action="resolveReview"
                        submit="Record decision"
                        redirectTo={
                          "/desk/review" +
                          (p.student
                            ? "?student=" + encodeURIComponent(p.student)
                            : "") +
                          "#decision-history"
                        }
                      >
                        <Hidden name="reviewId" value={r.id} />
                        <Select
                          name="mode"
                          label="Decision"
                          options={[
                            ["close", "Close without financial change"],
                            ...(u.role === "ADMIN"
                              ? [["approve", "Approve and post to ledger"]]
                              : []),
                          ]}
                        />
                        <Field
                          label="Decision reason"
                          name="reason"
                          maxLength={500}
                        />
                      </Form>
                    </Fold>
                  ) : (
                    <p>Awaiting administrator approval</p>
                  )}
                </article>
              ))}
              <Pagination
                info={info}
                label={resolved ? "Decision history" : "Open cases"}
                param={resolved ? "history" : "open"}
              />
            </Section>
          );
        })}
      </SectionTabs>
    </>
  );
}

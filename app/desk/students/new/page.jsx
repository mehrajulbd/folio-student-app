import { guard } from "@/lib/auth.mjs";
import { Head, Back } from "@/components/ui";
import { StudentForm } from "@/components/student-form";
import { batches } from "@/lib/views.mjs";
export const metadata = { title: "Enrol student" };

export default async function Page() {
  await guard();
  return (
    <>
      <Back href="/desk/students">Student register</Back>
      <Head
        title="Enrol student"
        sub="The selected programme supplies the initial fee. The registry generates the student ID."
      />
      <StudentForm batches={await batches()} />
    </>
  );
}

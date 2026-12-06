import { redirect } from "next/navigation";
import { account } from "@/lib/auth.mjs";
export default async function Home() {
  const a = await account();
  redirect(!a ? "/login" : a.role === "STUDENT" ? "/student" : "/desk");
}

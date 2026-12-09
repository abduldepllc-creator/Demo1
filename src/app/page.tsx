import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LOGIN_PATH, ROLE_HOME } from "@/constants/routes";
import { getSessionUser } from "@/lib/auth/dal";

// "/" has no content of its own: it sends each user to their area.
// src/proxy.ts normally redirects before this renders; this is the fallback.
export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <RedirectByRole />
    </Suspense>
  );
}

async function RedirectByRole(): Promise<null> {
  const user = await getSessionUser();
  redirect(user ? ROLE_HOME[user.role] : LOGIN_PATH);
}

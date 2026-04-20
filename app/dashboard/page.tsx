import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";

import { DomainList } from "@/components/domain-list";
import { PaywallGate } from "@/components/paywall-gate";
import { ACCESS_COOKIE_NAME, isAccessCookieValid } from "@/lib/access";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/");
  }

  const cookieStore = await cookies();
  const accessCookie = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  const hasAccess = Boolean(accessCookie && isAccessCookieValid(accessCookie, userId));

  return (
    <main className="section-wrap py-10 sm:py-14">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-100">Your DNS monitoring dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage monitored domains and inspect record health from the latest checks.
        </p>
      </div>
      {hasAccess ? <DomainList /> : <PaywallGate />}
    </main>
  );
}

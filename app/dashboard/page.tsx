import Link from "next/link";
import { requireUserIdFromServerCookie } from "@/lib/access";
import { DomainList } from "@/components/domain-list";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await requireUserIdFromServerCookie();

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#e6edf3]">DNS Operations Dashboard</h1>
          <p className="mt-1 text-sm text-[#8b949e]">
            Monitor live DNS health, trigger checks instantly, and track trend history over time.
          </p>
        </div>
        <Link href="/">
          <Button variant="secondary">Back to Landing Page</Button>
        </Link>
      </header>

      <DomainList />
    </main>
  );
}

import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
import { ELECTION_NAME } from "@/lib/constants";
import { getOperator } from "@/lib/operator";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  await ensureSeed();
  const operator = await getOperator();
  return (
    <AppShell operator={operator} election={ELECTION_NAME}>
      {children}
    </AppShell>
  );
}

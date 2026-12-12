import { notFound } from "next/navigation";
import Link from "next/link";
import { TransferForm } from "@/components/VoterSubForms";
import { Alert, PageHeader, btnSecondary } from "@/components/ui";
import { getVoter, listConstituencyOptions, listStationOptions } from "@/lib/queries";

export const metadata = { title: "Transfer vote" };

export default async function TransferPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [v, cons, stations] = await Promise.all([getVoter(id), listConstituencyOptions(), listStationOptions()]);
  if (!v) notFound();
  const blocked = v.status === "removed" || v.status === "deceased" ? `A ${v.status} voter cannot be transferred.` : v.hasVoted ? "This voter has already voted in the current cycle, so the vote cannot be transferred." : null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Transfer vote to another constituency"
        subtitle={`${v.firstName} ${v.lastName} · ${v.voterNo} · currently ${v.constituencyCode} ${v.constituencyName}`}
        breadcrumbs={[
          { label: "Voter Registry", href: "/voters" },
          { label: v.voterNo, href: `/voters/${v.id}` },
          { label: "Transfer" },
        ]}
      />
      {blocked ? (
        <>
          <Alert tone="error">{blocked}</Alert>
          <Link href={`/voters/${v.id}`} className={btnSecondary}>
            Back to profile
          </Link>
        </>
      ) : (
        <TransferForm voterId={v.id} currentConstituencyId={v.constituencyId} constituencies={cons} stations={stations} />
      )}
    </div>
  );
}

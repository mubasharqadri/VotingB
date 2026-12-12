import VoterForm from "@/components/VoterForm";
import { PageHeader } from "@/components/ui";
import { createVoter } from "@/lib/actions";
import { listConstituencyOptions, listStationOptions } from "@/lib/queries";

export const metadata = { title: "Register voter" };

export default async function NewVoterPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [cons, stations] = await Promise.all([listConstituencyOptions(), listStationOptions()]);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Register a voter"
        subtitle="A unique voter number is generated automatically from the constituency code."
        breadcrumbs={[{ label: "Voter Registry", href: "/voters" }, { label: "New voter" }]}
      />
      <VoterForm
        action={createVoter}
        constituencies={cons}
        stations={stations}
        initial={{ constituencyId: sp.constituency ?? "", status: "pending" }}
        submitLabel="Register voter"
        cancelHref="/voters"
      />
    </div>
  );
}

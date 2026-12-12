import { notFound } from "next/navigation";
import VoterForm from "@/components/VoterForm";
import { PageHeader } from "@/components/ui";
import { updateVoter } from "@/lib/actions";
import { getVoter, listConstituencyOptions, listStationOptions } from "@/lib/queries";

export const metadata = { title: "Edit voter" };

export default async function EditVoterPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [voter, cons, stations] = await Promise.all([getVoter(id), listConstituencyOptions(), listStationOptions()]);
  if (!voter) notFound();
  const sameAddress =
    voter.permanentStreet === voter.currentStreet &&
    voter.permanentHouse === voter.currentHouse &&
    voter.permanentAddress === voter.currentAddress;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={`Edit ${voter.firstName} ${voter.lastName}`}
        subtitle={`Voter no. ${voter.voterNo}`}
        breadcrumbs={[
          { label: "Voter Registry", href: "/voters" },
          { label: voter.voterNo, href: `/voters/${voter.id}` },
          { label: "Edit" },
        ]}
      />
      <VoterForm
        action={updateVoter}
        voterId={id}
        constituencies={cons}
        stations={stations}
        lockConstituency
        transferHref={`/voters/${id}/transfer`}
        initial={{
          firstName: voter.firstName,
          lastName: voter.lastName,
          fatherName: voter.fatherName,
          nationalId: voter.nationalId,
          cnicIssueDate: voter.cnicIssueDate ?? "",
          cnicExpiryDate: voter.cnicExpiryDate ?? "",
          ntn: voter.ntn,
          dateOfBirth: voter.dateOfBirth,
          gender: voter.gender,
          phone: voter.phone,
          email: voter.email,
          permanentStreet: voter.permanentStreet,
          permanentHouse: voter.permanentHouse,
          permanentAddress: voter.permanentAddress,
          currentStreet: voter.currentStreet,
          currentHouse: voter.currentHouse,
          currentAddress: voter.currentAddress,
          sameAddress: sameAddress ? "on" : "",
          residence: voter.residence,
          abroadCountry: voter.abroadCountry,
          abroadCity: voter.abroadCity,
          education: voter.education,
          occupation: voter.occupation,
          businessName: voter.businessName,
          isDisabled: voter.isDisabled ? "on" : "",
          disabilityType: voter.disabilityType,
          disabilityNote: voter.disabilityNote,
          familyNo: voter.familyNo,
          constituencyId: String(voter.constituencyId),
          pollingStationId: voter.pollingStationId ? String(voter.pollingStationId) : "",
          status: voter.status,
          dateOfDeath: voter.dateOfDeath ?? "",
        }}
        submitLabel="Save changes"
        cancelHref={`/voters/${id}`}
      />
    </div>
  );
}

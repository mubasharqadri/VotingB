import { ConstituencyForm } from "@/components/ConstituencyForms";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "New constituency" };

export default function NewConstituencyPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="New constituency"
        subtitle="Define an electoral constituency. Add polling stations after creating it."
        breadcrumbs={[{ label: "Constituencies", href: "/constituencies" }, { label: "New" }]}
      />
      <ConstituencyForm />
    </div>
  );
}

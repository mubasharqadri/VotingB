import ImportForm from "@/components/ImportForm";
import { Alert, Card, PageHeader, btnSecondary } from "@/components/ui";
import { EXCHANGE_LISTS } from "@/lib/report-catalogue";

export const metadata = { title: "Data Exchange (Excel)" };

export default function DataExchangePage() {
  return (
    <>
      <PageHeader
        title="Data Exchange — Excel upload & download"
        subtitle="Download lists as Excel workbooks, edit them offline and upload them back, or bulk-load new records from the template."
      />
      <Alert tone="info">
        <strong>How it works:</strong> 1) Download the <em>template</em> (or the current list), 2) fill or edit the rows — keep the column headings,
        3) save as <strong>.xlsx</strong>, 4) upload. Each row is validated; valid rows are saved and rejected rows are listed with the reason. Up to 5,000 rows / 5 MB per upload.
      </Alert>

      <div className="space-y-6">
        {EXCHANGE_LISTS.map((l) => (
          <Card key={l.id} title={l.title} description={l.help}>
            <div className="mb-5 flex flex-wrap gap-2">
              <a href={`/api/reports/${l.id}?format=xlsx&orientation=landscape`} className={btnSecondary}>
                ⬇ Download current list (Excel)
              </a>
              <a href={`/api/reports/${l.id}?format=xlsx&template=1&orientation=landscape`} className={btnSecondary}>
                ⬇ Download upload template (Excel)
              </a>
            </div>
            <ImportForm listId={l.id} title={l.title} />
          </Card>
        ))}
      </div>
    </>
  );
}

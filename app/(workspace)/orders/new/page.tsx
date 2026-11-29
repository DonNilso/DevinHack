import { ApplicationIntake } from "@/components/application-intake";
import { myExporter, requireRole } from "@/lib/db";
export default async function NewOrder() {
  await requireRole("exporter");
  const exp = await myExporter();
  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <div>
          <h1>New financing application</h1>
          <p className="tp-lead">
            Drop an LC or export contract PDF for automatic MT700 extraction,
            or enter the order terms manually.
          </p>
        </div>
      </div>
      <ApplicationIntake
        exporterName={exp?.legal_name ?? ""}
        exporterIec={exp?.iec_code ?? ""}
      />
    </div>
  );
}

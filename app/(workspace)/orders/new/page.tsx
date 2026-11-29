import { Action } from "@/components/action";
import { requireRole } from "@/lib/db";
import { upload } from "./actions";
export default async function NewOrder() {
  await requireRole("exporter");
  return (
    <>
      <p className="eyebrow">ORDERS &nbsp; / &nbsp; NEW APPLICATION</p>
      <h1>Upload an export order</h1>
      <p>
        Extract the terms of a buyer&apos;s credit or contract into a private
        financing pack.
      </p>
      <section className="card">
        <Action run={upload} title="Upload and extract">
          <label>
            Document type
            <select name="kind">
              <option value="lc">Letter of credit</option>
              <option value="contract">Export contract</option>
            </select>
          </label>
          <label>
            Original document · PDF, up to 3 MiB
            <input type="file" name="file" accept="application/pdf" required />
          </label>
        </Action>
      </section>
      <p>
        Fictional specimens:{" "}
        <a className="text-link" href="/samples/clean-lc.pdf" download>
          Clean MT700
        </a>{" "}
        ·{" "}
        <a
          className="text-link"
          href="/samples/beneficiary-mismatch-lc.pdf"
          download
        >
          Beneficiary mismatch
        </a>
      </p>
    </>
  );
}

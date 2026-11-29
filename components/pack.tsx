import { Action } from "./action";
import { prepare, deliver } from "@/app/(workspace)/orders/[id]/pack";
type Row = Record<string, any>;
export function Pack({
  id,
  app,
  exporter: exp,
}: {
  id: string;
  app: Row | null;
  exporter: Row | null;
}) {
  return (
    <section className="card stack">
      <p className="eyebrow">BANK DISPATCH</p>
      <h2>Bandhan packing credit</h2>
      {app ? (
        <>
          <a
            className="text-link"
            href={`/api/document/${app.form_document_id}`}
            target="_blank"
            rel="noreferrer"
          >
            Preview unsigned bank form ↗
          </a>
          <p>Application: {app.status}</p>
          {["draft", "sent"].includes(app.status) && (
            <Action
              run={deliver}
              title={
                app.status === "draft"
                  ? "Send to partner bank"
                  : "Retry exporter notification"
              }
            >
              <input type="hidden" name="order" value={id} />
              <input type="hidden" name="application" value={app.id} />
              <label>
                <input type="checkbox" required name="send" />I reviewed this
                PDF and authorize sending it and the original LC to the
                configured partner bank inbox.
              </label>
            </Action>
          )}
        </>
      ) : (
        <Action run={prepare} title="Prepare unsigned PDF">
          <input type="hidden" name="order" value={id} />
          <div className="fields">
            {[
              ["branch", "Branch", exp?.branch],
              ["account", "Current account", exp?.current_account_no],
              ["credit", "Credit account", exp?.pc_credit_account_no],
              [
                "margin",
                "Advance percentage",
                exp?.packing_credit_margin_pct ?? 75,
              ],
              [
                "advance",
                "Advance already received (LC currency)",
                exp?.advance_received_usd ?? 0,
              ],
              ["licence", "Licence details", "Not applicable"],
            ].map(([k, name, v]) => (
              <label key={k}>
                {name}
                <input name={k} required defaultValue={v ?? ""} />
              </label>
            ))}
            <label>
              Shipment mode
              <select name="mode" required defaultValue="">
                <option value="" disabled>
                  Select mode
                </option>
                <option>SEA</option>
                <option>AIR</option>
                <option>ROAD</option>
              </select>
            </label>
            <label>
              Interest equalisation
              <select name="ies" defaultValue="" required>
                <option disabled value="">
                  Confirm eligibility
                </option>
                <option value="no">Not requested</option>
                <option value="yes">Eligible and requested</option>
              </select>
            </label>
          </div>
          <label>
            <input name="assumptions" type="checkbox" required />I checked these
            bank details, assumptions, scheme eligibility and the enclosed order
            declaration. No signature is applied.
          </label>
        </Action>
      )}
    </section>
  );
}

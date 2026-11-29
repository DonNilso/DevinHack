import { Action } from "./action";
import { confirm } from "@/app/(workspace)/review/actions";
import { Pack } from "./pack";
type Row = Record<string, any>;
export function Confirmation({
  id,
  confirmed,
  latestApp,
  exporter,
}: {
  id: string;
  confirmed: boolean;
  latestApp: Row | null;
  exporter: Row | null;
}) {
  return confirmed ? (
    <Pack id={id} app={latestApp} exporter={exporter} />
  ) : (
    <section className="card stack">
      <h2>Exporter confirmation</h2>
      <Action run={confirm} title="Confirm pack">
        <input type="hidden" name="order" value={id} />
        <label>
          <input name="ack" type="checkbox" required />I have checked the
          extracted terms, recommendation and checklist. This does not sign or
          send the bank form.
        </label>
      </Action>
    </section>
  );
}

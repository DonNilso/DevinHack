import {Action} from "./action";
import {confirm} from "@/app/(workspace)/review/actions";
export function Confirmation({id,confirmed}:{id:string;confirmed:boolean}){return <section className="card stack"><h2>Exporter confirmation</h2>{confirmed?<p className="notice">Pack confirmed. Prepare the bank form next.</p>:<Action run={confirm} title="Confirm pack"><input type="hidden" name="order" value={id}/><label><input name="ack" type="checkbox" required/>I have checked the extracted terms, recommendation and checklist. This does not sign or send the bank form.</label></Action>}</section>}

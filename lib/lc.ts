import { z } from "zod";
import { normalize } from "./identity";
const text = z.string().max(2800),
  date = z.iso.date().nullable();
export const lcSchema = z.object({
  lc_number: text,
  buyer_name: text,
  buyer_address: text,
  beneficiary_name: text,
  beneficiary_address: text,
  issuing_bank: text,
  advising_bank: text,
  currency: z.string().regex(/^[A-Z]{3}$/),
  amount: z.number().positive(),
  expiry_date: date,
  shipment_date: date,
  expected_payment_date: date.optional(),
  iec_in_47a: text,
  invoice_number: text,
  invoice_date: date,
  incoterms: text,
  goods: text,
  hs_code: text,
  port_loading: text,
  port_discharge: text,
  origin: text,
  documents_required: z.array(text),
  extra_mt700: z.array(z.object({ tag: text, value: text })),
  confidence: z.number().min(0).max(1),
  discrepancies: z.array(text),
});
export type LC = z.infer<typeof lcSchema>;
export function discrepancies(
  lc: LC,
  profile: { legal_name: string; iec_code: string },
  now = Date.now(),
) {
  const flags = new Set(lc.discrepancies);
  if (normalize(lc.beneficiary_name) !== normalize(profile.legal_name))
    flags.add("Beneficiary name differs from the exporter profile.");
  if (lc.iec_in_47a && normalize(lc.iec_in_47a) !== normalize(profile.iec_code))
    flags.add("IEC in 47A differs from the exporter profile.");
  if (!lc.expiry_date || Date.parse(lc.expiry_date) - now < 14 * 86400_000)
    flags.add("Expiry is missing, past, or less than 14 days away.");
  if (!lc.lc_number || !lc.buyer_name || !lc.issuing_bank)
    flags.add("Key LC identifiers are missing.");
  return [...flags];
}

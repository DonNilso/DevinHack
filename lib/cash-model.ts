export const FX_USD_INR = 83.4;
export const STARTING_BALANCE_LAKH = 18.4;
export const FORECAST_DAYS = 90;
export const BASE_DATE_UTC = Date.UTC(2026, 10, 29); // 29 Nov 2026

export interface CashFlowEvent {
  day: number;
  amountLakh: number;
  label: string;
  sample?: boolean;
}

export interface FinancingOption {
  key: "nord" | "elb" | "disc";
  name: string;
  sub: string;
  costLakh: number;
  flows: CashFlowEvent[];
}

export const BASE_CASH_FLOWS: CashFlowEvent[] = [
  { day: 2, amountLakh: -14.2, label: "Salaries and rent" },
  { day: 6, amountLakh: -1.8, label: "Term loan EMI" },
  { day: 9, amountLakh: -15.0, label: "Yarn for Nordhafen order" },
  { day: 13, amountLakh: 9.8, label: "Customer payments (Zoho)" },
  {
    day: 19,
    amountLakh: 43.4,
    label: "Maison Ferrand pays USD 52,000 (sample)",
    sample: true,
  },
  {
    day: 19,
    amountLakh: -32.5,
    label: "Ferrand PCFC repaid (sample)",
    sample: true,
  },
  { day: 23, amountLakh: -16.0, label: "Yarn for Elbtor order" },
  { day: 27, amountLakh: 10.6, label: "Customer payments (Zoho)" },
  { day: 33, amountLakh: -14.2, label: "Salaries and rent" },
  { day: 37, amountLakh: -1.8, label: "Term loan EMI" },
  { day: 37, amountLakh: -12.0, label: "Knitting for Nordhafen order" },
  { day: 44, amountLakh: 10.2, label: "Customer payments (Zoho)" },
  { day: 51, amountLakh: -14.0, label: "Knitting for Elbtor order" },
  { day: 58, amountLakh: 10.4, label: "Customer payments (Zoho)" },
  { day: 60, amountLakh: -11.0, label: "Dyeing and trims for Nordhafen" },
  { day: 64, amountLakh: -14.2, label: "Salaries and rent" },
  { day: 68, amountLakh: -1.8, label: "Term loan EMI" },
  { day: 72, amountLakh: 9.9, label: "Customer payments (Zoho)" },
  { day: 75, amountLakh: -10.0, label: "Dyeing and trims for Elbtor" },
  { day: 86, amountLakh: 10.3, label: "Customer payments (Zoho)" },
];

export function financingOptions(nordApplied = false): FinancingOption[] {
  return [
    {
      key: "nord",
      name: "Nordhafen PCFC from Bandhan",
      sub: "USD 45,900 at 6.4% · repaid when the buyer pays in March",
      costLakh: (((45900 * FX_USD_INR) / 1e5) * 0.064 * 90) / 365,
      flows: [
        {
          day: nordApplied ? 3 : 4,
          amountLakh: Number(((45900 * FX_USD_INR) / 1e5).toFixed(1)),
          label: "Nordhafen PCFC arrives",
        },
      ],
    },
    {
      key: "elb",
      name: "Elbtor PCFC once the LC is amended",
      sub: "USD 51,300 at 6.4% · needs Elbtor to fix 3 LC problems first",
      costLakh: (((51300 * FX_USD_INR) / 1e5) * 0.064 * 69) / 365,
      flows: [
        {
          day: 21,
          amountLakh: Number(((51300 * FX_USD_INR) / 1e5).toFixed(1)),
          label: "Elbtor PCFC arrives (after amendment)",
        },
      ],
    },
    {
      key: "disc",
      name: "Discount open invoices with Bandhan",
      sub: "80% of ₹37L in eligible invoices now · fee about 1.2%",
      costLakh: 37 * 0.8 * 0.012,
      flows: [
        { day: 6, amountLakh: 29.6, label: "Invoice discounting advance" },
        {
          day: 13,
          amountLakh: -5.0,
          label: "Discounted invoice collected by bank",
        },
        {
          day: 27,
          amountLakh: -6.0,
          label: "Discounted invoice collected by bank",
        },
        {
          day: 44,
          amountLakh: -6.0,
          label: "Discounted invoice collected by bank",
        },
        {
          day: 58,
          amountLakh: -6.0,
          label: "Discounted invoice collected by bank",
        },
        {
          day: 72,
          amountLakh: -6.6,
          label: "Discounted invoice collected by bank",
        },
      ],
    },
  ];
}

export function fmtForecastDate(dayOffset: number): string {
  return new Date(BASE_DATE_UTC + dayOffset * 86400_000).toLocaleDateString(
    "en-GB",
    {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    },
  );
}

export function fmtLakh(v: number): string {
  return `${v < 0 ? "−" : ""}₹${Math.abs(v).toFixed(1)}L`;
}

export function simulateCash(
  selected: Partial<Record<"nord" | "elb" | "disc", boolean>>,
  nordApplied = false,
) {
  const opts = financingOptions(nordApplied);
  const events: CashFlowEvent[] = [...BASE_CASH_FLOWS];
  for (const o of opts) {
    if (selected[o.key]) events.push(...o.flows);
  }
  const daily = Array<number>(FORECAST_DAYS + 1).fill(0);
  for (const e of events) {
    if (e.day >= 0 && e.day <= FORECAST_DAYS) daily[e.day] += e.amountLakh;
  }
  let balance = STARTING_BALANCE_LAKH;
  const balances = daily.map((delta) => {
    balance += delta;
    return balance;
  });
  let min = Infinity;
  let minDay = 0;
  balances.forEach((v, i) => {
    if (v < min) {
      min = v;
      minDay = i;
    }
  });
  const costLakh = opts.reduce(
    (sum, o) => sum + (selected[o.key] ? o.costLakh : 0),
    0,
  );
  return {
    events: events.sort((a, b) => a.day - b.day),
    balances,
    min,
    minDay,
    end: balances[FORECAST_DAYS],
    costLakh,
  };
}

export const SAMPLE_IN_PROGRESS_ORDER = {
  id: "sample-maison-ferrand",
  buyerName: "Maison Ferrand SARL",
  subtitle: "6,000 knitted cardigans · PCFC from Bandhan",
  amountLabel: "USD 39,000",
  stepIndex: 4,
  expect:
    "Shipped on 4 Nov. The buyer pays USD 52,000 by 18 Dec, which repays the loan automatically.",
  sample: true,
};

export const SAMPLE_REPAID_SUMMARY = {
  text: "Repaid this year: Lindqvist Textil AB, USD 40,800, closed 14 Oct",
  sample: true,
};

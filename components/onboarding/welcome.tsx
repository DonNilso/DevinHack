"use client";
import { Clock3, FileStack, Lock, Repeat2 } from "lucide-react";
import { Next } from "./ui";
import type { StepProps } from "./types";

const benefits = [
  {
    Icon: Repeat2,
    title: "One reusable financial identity",
    text: "Share your business details and financial data once. Reuse them for every export order.",
  },
  {
    Icon: FileStack,
    title: "Simpler financing applications",
    text: "We prepare the bank's application pack from your order, so you fill in far fewer forms.",
  },
  {
    Icon: Lock,
    title: "You stay in control of your data",
    text: "You choose what to connect. Nothing goes to a bank until you confirm an application.",
  },
];
export function Welcome({ go }: StepProps) {
  return (
    <section className="ob-welcome">
      <div className="ob-welcome-intro">
        <p className="eyebrow">
          <span className="dot" /> EXPORTER ONBOARDING
        </p>
        <h1>Welcome to Trade Passport</h1>
        <p className="lede">
          Connect your financial information once, and we will help you prepare
          applications for export financing whenever a new order arrives.
        </p>
        <Next autoFocus onClick={() => go(1)}>
          Get started
        </Next>
        <p className="ob-meta">
          <Clock3 size={14} aria-hidden /> About 5 minutes. Keep your GSTIN, IEC
          and PAN to hand.
        </p>
      </div>
      <ul className="ob-benefits">
        {benefits.map(({ Icon, title, text }) => (
          <li key={title}>
            <span className="ob-icon">
              <Icon size={20} aria-hidden />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

"use client";
import { useRef, useState } from "react";
import {
  Check,
  Download,
  FileCheck2,
  FileSignature,
  FileText,
  Info,
  PenLine,
  UploadCloud,
  X,
} from "lucide-react";
import { Action, useDemoReadOnly } from "@/components/action";
import { createManual, upload } from "@/app/(workspace)/orders/new/actions";

type Kind = "lc" | "contract";
type Mode = "upload" | "manual";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export function ApplicationIntake({
  exporterName,
  exporterIec,
}: {
  exporterName: string;
  exporterIec: string;
}) {
  const [mode, setMode] = useState<Mode>("upload");
  const [kind, setKind] = useState<Kind>("lc");
  const [dragging, setDragging] = useState(false);
  const [fileInfo, setFileInfo] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const readOnly = useDemoReadOnly();

  function assignFile(file: File | null) {
    setFileError(null);
    if (!file) {
      setFileInfo(null);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (
      file.type &&
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setFileError("Only PDF files are accepted.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFileError("File exceeds the 3 MiB limit.");
      return;
    }
    if (inputRef.current) {
      const dt = new DataTransfer();
      dt.items.add(file);
      inputRef.current.files = dt.files;
    }
    setFileInfo({ name: file.name, size: file.size });
  }

  return (
    <div className="intake-wrap">
      <div
        className="mode-switch"
        role="tablist"
        aria-label="Application entry mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "upload"}
          className={`mode-tab ${mode === "upload" ? "active" : ""}`}
          onClick={() => setMode("upload")}
        >
          <UploadCloud size={16} />
          Upload PDF &amp; extract
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          className={`mode-tab ${mode === "manual" ? "active" : ""}`}
          onClick={() => setMode("manual")}
        >
          <PenLine size={16} />
          Fill form manually
        </button>
      </div>

      {readOnly && (
        <p className="intake-note" role="note">
          <Info size={16} aria-hidden />
          <span>
            <strong>This shared demo is read-only.</strong> You can try both
            entry modes, but submitting is turned off, so no application is
            created.
          </span>
        </p>
      )}

      <section className="card intake-card">
        {mode === "upload" ? (
          <Action run={upload} title="Upload and extract">
            <input type="hidden" name="kind" value={kind} />
            <div
              className={`dropzone ${dragging ? "dragging" : ""} ${fileInfo ? "has-file" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                assignFile(e.dataTransfer.files?.[0] ?? null);
              }}
              onClick={() => inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                type="file"
                name="file"
                accept="application/pdf"
                aria-label="Upload PDF"
                required
                className="sr-only"
                onChange={(e) => assignFile(e.target.files?.[0] ?? null)}
              />
              {fileInfo ? (
                <div className="file-pill" onClick={(e) => e.stopPropagation()}>
                  <FileText size={20} />
                  <div className="file-meta">
                    <strong>{fileInfo.name}</strong>
                    <small>
                      {formatBytes(fileInfo.size)} · Ready to extract
                    </small>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Remove selected file"
                    onClick={() => assignFile(null)}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="dropzone-empty">
                  <span className="drop-icon">
                    <UploadCloud size={22} />
                  </span>
                  <strong>Drop your PDF here, or click to browse</strong>
                  <small>
                    {kind === "lc"
                      ? "SWIFT MT700 PDF · up to 3 MiB · Private encrypted storage"
                      : "Export contract PDF · up to 3 MiB · Private encrypted storage"}
                  </small>
                </div>
              )}
            </div>
            {fileError && (
              <p role="alert" className="alert">
                {fileError}
              </p>
            )}
            <div className="selector-block">
              <p className="eyebrow">DOCUMENT TYPE</p>
              <div
                className="kind-grid"
                role="radiogroup"
                aria-label="Document type"
              >
                {(
                  [
                    {
                      value: "lc" as const,
                      title: "Letter of credit",
                      sub: "SWIFT MT700 documentary credit from buyer’s bank",
                      Icon: FileCheck2,
                    },
                    {
                      value: "contract" as const,
                      title: "Export contract",
                      sub: "Confirmed purchase order or signed sales contract",
                      Icon: FileSignature,
                    },
                  ] as const
                ).map(({ value, title, sub, Icon }) => {
                  const selected = kind === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`kind-option ${selected ? "selected" : ""}`}
                      onClick={() => setKind(value)}
                    >
                      <div className="between">
                        <span className="control-icon">
                          <Icon size={18} />
                        </span>
                        <span className={`kind-check ${selected ? "on" : ""}`}>
                          {selected && <Check size={13} />}
                        </span>
                      </div>
                      <strong>{title}</strong>
                      <small>{sub}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </Action>
        ) : (
          <Action run={createManual} title="Create application">
            <input type="hidden" name="kind" value={kind} />
            <div className="selector-block">
              <p className="eyebrow">DOCUMENT TYPE</p>
              <div
                className="kind-grid"
                role="radiogroup"
                aria-label="Document type"
              >
                {(
                  [
                    {
                      value: "lc" as const,
                      title: "Letter of credit",
                      sub: "SWIFT MT700 documentary credit from buyer’s bank",
                      Icon: FileCheck2,
                    },
                    {
                      value: "contract" as const,
                      title: "Export contract",
                      sub: "Confirmed purchase order or signed sales contract",
                      Icon: FileSignature,
                    },
                  ] as const
                ).map(({ value, title, sub, Icon }) => {
                  const selected = kind === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`kind-option ${selected ? "selected" : ""}`}
                      onClick={() => setKind(value)}
                    >
                      <div className="between">
                        <span className="control-icon">
                          <Icon size={18} />
                        </span>
                        <span className={`kind-check ${selected ? "on" : ""}`}>
                          {selected && <Check size={13} />}
                        </span>
                      </div>
                      <strong>{title}</strong>
                      <small>{sub}</small>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="form-section">
              <p className="eyebrow">CREDIT &amp; VALUE</p>
              <div className="form-grid">
                <label>
                  {kind === "lc" ? "LC number *" : "Contract / PO reference *"}
                  <input
                    name="lc_number"
                    placeholder={
                      kind === "lc" ? "HCB/ILC/26/004417" : "PO-2026-0912"
                    }
                    required
                  />
                </label>
                <label>
                  Proforma / Invoice number
                  <input name="invoice_number" placeholder="SKE/PI/2026/140" />
                </label>
                <label>
                  Currency *
                  <select name="currency" defaultValue="USD">
                    <option value="USD">USD — US Dollar</option>
                    <option value="EUR">EUR — Euro</option>
                    <option value="GBP">GBP — British Pound</option>
                    <option value="INR">INR — Indian Rupee</option>
                  </select>
                </label>
                <label>
                  Order amount *
                  <input
                    name="amount"
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="61200"
                    required
                  />
                </label>
                <label>
                  Expiry date
                  <input name="expiry_date" type="date" />
                </label>
                <label>
                  Latest shipment date
                  <input name="shipment_date" type="date" />
                </label>
              </div>
            </div>

            <div className="form-section">
              <p className="eyebrow">COUNTERPARTIES</p>
              <div className="form-grid">
                <label>
                  Buyer legal name *
                  <input
                    name="buyer_name"
                    placeholder="NORDHAFEN APPAREL GMBH"
                    required
                  />
                </label>
                <label>
                  Buyer address
                  <input name="buyer_address" placeholder="Hamburg, Germany" />
                </label>
                <label>
                  Issuing bank
                  <input
                    name="issuing_bank"
                    placeholder="HANSEATIC COMMERCIAL BANK AG"
                  />
                </label>
                <label>
                  Advising bank
                  <input name="advising_bank" placeholder="Bandhan Bank Ltd" />
                </label>
                <label>
                  Beneficiary name
                  <input name="beneficiary_name" defaultValue={exporterName} />
                </label>
                <label>
                  IEC code (47A)
                  <input name="iec_in_47a" defaultValue={exporterIec} />
                </label>
              </div>
            </div>

            <div className="form-section">
              <p className="eyebrow">SHIPMENT &amp; GOODS</p>
              <div className="form-grid">
                <label className="span-2">
                  Goods description
                  <input
                    name="goods"
                    placeholder="100% Organic Cotton Knitted T-Shirts"
                  />
                </label>
                <label>
                  HS code
                  <input name="hs_code" placeholder="6109.10" />
                </label>
                <label>
                  Incoterms
                  <input name="incoterms" placeholder="FOB Tuticorin" />
                </label>
                <label>
                  Port of loading
                  <input name="port_loading" placeholder="Tuticorin, India" />
                </label>
                <label>
                  Port of discharge
                  <input name="port_discharge" placeholder="Hamburg, Germany" />
                </label>
              </div>
            </div>
          </Action>
        )}
      </section>

      <div className="specimen-bar">
        <span className="eyebrow">TEST SPECIMENS</span>
        <div className="specimen-links">
          <a className="specimen-chip" href="/samples/clean-lc.pdf" download>
            <Download size={14} /> Clean MT700 PDF
          </a>
          <a
            className="specimen-chip"
            href="/samples/beneficiary-mismatch-lc.pdf"
            download
          >
            <Download size={14} /> Beneficiary mismatch PDF
          </a>
        </div>
      </div>
    </div>
  );
}

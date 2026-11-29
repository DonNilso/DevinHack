"use client";
import { CheckCircle2, LoaderCircle, Upload, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import type {
  RemoveAction,
  UploadAction,
  UploadedDoc,
  UploadKind,
} from "./types";

export function UploadRow({
  label,
  optional = false,
  hint,
  docKind,
  slot,
  fileNamePrefix,
  value,
  onChange,
  uploadAction,
  removeAction,
  disabled = false,
  preview = false,
  readOnly = false,
}: {
  label: string;
  optional?: boolean;
  hint: string;
  docKind: UploadKind;
  slot: string;
  fileNamePrefix?: string;
  value?: UploadedDoc | null;
  onChange: (
    doc: UploadedDoc | null,
    extracted?: Record<string, string>,
  ) => void;
  uploadAction?: UploadAction;
  removeAction?: RemoveAction;
  disabled?: boolean;
  preview?: boolean;
  readOnly?: boolean;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    if (file.size > 3 * 1024 * 1024) {
      setError("Select a PDF up to 3 MB.");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Upload a PDF file.");
      return;
    }
    if (preview || readOnly || !uploadAction) {
      onChange({ name: file.name, localOnly: true });
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", docKind);
      form.set("slot", slot);
      if (fileNamePrefix) form.set("prefix", fileNamePrefix);
      const res = await uploadAction(form);
      if (!res.ok) {
        setError(res.error);
      } else {
        onChange(res.doc, res.extracted);
      }
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className={`ob-upload-row ${value ? "ob-upload-done" : ""}`}>
      <div className="ob-upload-copy">
        <div className="ob-upload-title">
          <label htmlFor={id}>{label}</label>
          {optional && <span className="ob-tag">optional</span>}
        </div>
        <p className="ob-upload-hint">{hint}</p>
        {error && (
          <p role="alert" className="ob-tone-red ob-upload-err">
            {error}
          </p>
        )}
      </div>
      <div className="ob-upload-actions">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="application/pdf,.pdf"
          className="ob-sr"
          disabled={disabled || busy}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        {value ? (
          <div className="ob-upload-attached">
            <CheckCircle2 size={15} className="ob-tone-green" aria-hidden />
            <span className="ob-upload-name" title={value.name}>
              {value.name}
            </span>
            <button
              type="button"
              className="ob-link-btn"
              disabled={disabled || busy}
              onClick={async () => {
                setError(undefined);
                if (
                  value.documentId &&
                  !value.localOnly &&
                  removeAction &&
                  !preview &&
                  !readOnly
                ) {
                  setBusy(true);
                  try {
                    const res = await removeAction(value.documentId);
                    if (!res.ok) {
                      setError(res.error);
                      return;
                    }
                  } finally {
                    setBusy(false);
                  }
                }
                if (inputRef.current) inputRef.current.value = "";
                onChange(null);
              }}
            >
              <X size={13} aria-hidden /> Remove
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="button secondary ob-upload-btn"
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? (
              <>
                <LoaderCircle size={14} className="ob-spin" /> Reading…
              </>
            ) : (
              <>
                <Upload size={14} /> Upload
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

"use client";
import { useState, useTransition } from "react";
import { saveLook } from "@/app/account-actions";
import { OPTIONS } from "@/lib/settings";
import { applyLook } from "./applyLook";

export default function LookForm({ initial }) {
  const [look, setLook] = useState(initial);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const choose = (key, value) => {
    const next = { ...look, [key]: value };
    setLook(next);
    applyLook(next);
    start(async () => {
      const res = await saveLook(next);
      setError(res?.error || "");
    });
  };
  return (
    <div className="card space-y-5 p-5">
      {Object.entries(OPTIONS).map(([key, { label, values }]) => (
        <fieldset key={key}>
          <legend className="mb-2 text-sm font-semibold">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {values.map(([value, text]) => (
              <button key={value} type="button" aria-pressed={look[key] === value} onClick={() => choose(key, value)} className={look[key] === value ? "btn-primary" : "btn-ghost"}>
                {text}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <p className="rounded-md border border-line p-3">Preview: Plants make their own food using sunlight, water and air.</p>
      {error && <p className="text-sm text-pen" role="alert">{error}</p>}
    </div>
  );
}

"use client";

import { useFormStatus } from "react-dom";

export function TournamentSubmitButton({ label, className, disabled = false }: {
  label: string;
  className: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={disabled || pending}>
    {pending ? "Ukladám…" : label}
  </button>;
}

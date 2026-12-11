"use client";

import { useEffect, useState } from "react";

export function TournamentCoverPicker() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <div className="grid gap-2">
    <label className="text-sm font-bold">Vlastný obrázok<input className="block max-w-full text-sm" type="file" name="cover" accept="image/jpeg,image/png,image/webp" required onChange={event => {setWide(false); setFile(event.currentTarget.files?.[0] ?? null);}}/></label>
    {preview && <div>
      <p className="mb-1 text-xs font-bold text-slate-600">Orientačný náhľad karty</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={preview} src={preview} alt="Náhľad obrázka turnaja" onLoad={event => { const {naturalWidth, naturalHeight} = event.currentTarget; setWide(naturalWidth >= naturalHeight * 2.5); }} className={`h-28 w-full max-w-[320px] rounded-lg border bg-white ${wide ? "object-cover" : "object-contain p-2"}`}/>
    </div>}
  </div>;
}

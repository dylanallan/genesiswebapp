import { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { parseGedcom, type ImportRow } from '../../lib/gedcom';

// The tree screen loads at most 1,000 rows (the database's default page), so imports stop there.
const LIMIT = 1000;

export function GedcomImport({ existing, onImported }: { existing: number; onImported: () => void }) {
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  const read = async (file: File | undefined) => {
    setRows(null);
    if (!file) return;
    if (file.size > 10_000_000) return toast.error('That file is over 10 MB.');
    try {
      const parsed = parseGedcom(await file.text());
      if (!parsed.length) return toast.error('No people were found in that file.');
      if (existing + parsed.length > LIMIT)
        return toast.error(`That file has ${parsed.length} people. A tree can hold ${LIMIT} for now.`);
      setRows(parsed);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'That file could not be read.');
    }
  };

  const save = async () => {
    if (!rows) return;
    setBusy(true);
    const { error } = await supabase.from('family_members').insert(rows);
    setBusy(false);
    if (error) return toast.error('The import could not be saved. Nothing was added.');
    toast.success(`Added ${rows.length} people`);
    setRows(null);
    onImported();
  };

  return (
    <div className="mb-4 rounded-xl border bg-white p-4">
      <label className="block text-sm font-medium text-gray-900">
        Already have a tree? Import a GEDCOM (.ged) file
        <input type="file" accept=".ged,.gedcom" className="mt-2 block w-full text-sm"
          onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <p className="mt-2 text-xs text-gray-600">
        On Ancestry: tree settings, then Export tree. Photos and documents are not part of a GEDCOM file.
      </p>
      {rows && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span>
            Found {rows.length} people.
            {existing > 0 && ` Your tree already has ${existing}, and matching people will appear twice.`}
          </span>
          <button onClick={save} disabled={busy} className="rounded bg-gray-900 px-3 py-1.5 text-white disabled:opacity-50">
            {busy ? 'Importing…' : 'Import'}
          </button>
          <button onClick={() => setRows(null)} className="rounded border px-3 py-1.5">Cancel</button>
        </div>
      )}
    </div>
  );
}

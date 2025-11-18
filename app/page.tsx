"use client";

import { useCallback, useMemo, useRef, useState } from "react";

type MemberContact = {
  id: string;
  url: string;
  name?: string;
  address?: string;
  country?: string;
  website?: string;
  email?: string;
  telephone?: string;
  mobile?: string;
  fax?: string;
  poBox?: string;
  keyPerson?: string;
  regNo?: string;
  vatNo?: string;
  establishmentDate?: string;
};

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode("a".charCodeAt(0) + i));

function toCsv(rows: MemberContact[]) {
  const headers = [
    "id",
    "name",
    "address",
    "country",
    "website",
    "email",
    "telephone",
    "mobile",
    "fax",
    "poBox",
    "keyPerson",
    "regNo",
    "vatNo",
    "establishmentDate",
    "url",
  ];
  const escape = (val: unknown) => {
    const s = (val ?? "").toString();
    if (s.includes(",") || s.includes("\n") || s.includes('"')) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  };
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escape((row as any)[h])).join(","));
  }
  return lines.join("\n");
}

export default function Page() {
  const controllerRef = useRef<AbortController | null>(null);
  const [results, setResults] = useState<MemberContact[]>([]);
  const [progress, setProgress] = useState<{ letter?: string; done: number; total: number }>({ done: 0, total: LETTERS.length });
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    setIsRunning(true);
    setError(null);
    setResults([]);
    setProgress({ done: 0, total: LETTERS.length });
    const controller = new AbortController();
    controllerRef.current = controller;

    const aggregate: MemberContact[] = [];
    try {
      for (let i = 0; i < LETTERS.length; i++) {
        const letter = LETTERS[i];
        setProgress({ letter, done: i, total: LETTERS.length });
        const res = await fetch(`/api/scrape?letter=${letter}`, { signal: controller.signal });
        if (!res.ok) throw new Error(`Failed scraping letter ${letter}: ${res.status}`);
        const data = (await res.json()) as { members: MemberContact[] };
        aggregate.push(...data.members);
        setResults([...aggregate]);
      }
      setProgress({ done: LETTERS.length, total: LETTERS.length });
    } catch (e: any) {
      if (e.name === "AbortError") return;
      setError(e.message || String(e));
    } finally {
      setIsRunning(false);
      controllerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    controllerRef.current?.abort();
    setIsRunning(false);
  }, []);

  const downloadJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(results, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "taan-members.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [results]);

  const downloadCsv = useCallback(() => {
    const csv = toCsv(results);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "taan-members.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, [results]);

  const summary = useMemo(() => {
    const total = results.length;
    const withEmail = results.filter((r) => r.email).length;
    const withPhone = results.filter((r) => r.telephone || r.mobile).length;
    return { total, withEmail, withPhone };
  }, [results]);

  return (
    <div>
      <h1 style={{ fontSize: 28, marginBottom: 8 }}>TAAN Members Contact Extractor</h1>
      <p style={{ color: '#374151', marginBottom: 16 }}>Scrape contact details from TAAN members directory (letters A?Z). The process makes 26 small server requests to avoid timeouts.</p>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
        <button onClick={isRunning ? stop : start} style={{ padding: '10px 16px', background: isRunning ? '#991b1b' : '#065f46', color: 'white', borderRadius: 8, border: 0, cursor: 'pointer' }}>
          {isRunning ? 'Stop' : 'Scrape All (A?Z)'}
        </button>
        <button onClick={downloadJson} disabled={results.length === 0} style={{ padding: '10px 16px', background: '#1d4ed8', color: 'white', borderRadius: 8, border: 0, cursor: results.length ? 'pointer' : 'not-allowed' }}>
          Download JSON
        </button>
        <button onClick={downloadCsv} disabled={results.length === 0} style={{ padding: '10px 16px', background: '#7c3aed', color: 'white', borderRadius: 8, border: 0, cursor: results.length ? 'pointer' : 'not-allowed' }}>
          Download CSV
        </button>
      </div>

      <div style={{ marginBottom: 16, color: '#111827' }}>
        <div>Progress: {progress.done}/{progress.total}{progress.letter ? ` (letter: ${progress.letter.toUpperCase()})` : ''}</div>
        <div>Collected: {summary.total} members ? Emails: {summary.withEmail} ? Phones: {summary.withPhone}</div>
        {error && <div style={{ color: '#b91c1c' }}>Error: {error}</div>}
      </div>

      <div style={{ maxHeight: 420, overflow: 'auto', border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
        {results.slice(0, 200).map((m) => (
          <div key={m.id} style={{ padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
            <div style={{ fontWeight: 600 }}>{m.name ?? m.id}</div>
            <div style={{ fontSize: 12, color: '#4b5563' }}>{m.email ?? '?'} ? {m.telephone || m.mobile || '?'} ? {m.website || '?'}</div>
          </div>
        ))}
        {results.length > 200 && (
          <div style={{ marginTop: 8, color: '#6b7280' }}>
            Showing 200 of {results.length}. Download to view all.
          </div>
        )}
      </div>
    </div>
  );
}

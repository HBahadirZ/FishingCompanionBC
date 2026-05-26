import Papa from "papaparse";
import { jsPDF } from "jspdf";
import type { LogbookEntry } from "@/lib/types";

export function exportCsv(entries: LogbookEntry[]) {
  const rows = entries.map((e) => ({
    date: e.date,
    location: e.locationText,
    water: e.waterBodyName ?? "",
    species: e.species,
    count: e.count,
    sizeCm: e.sizeCm ?? "",
    weightG: e.weightG ?? "",
    gear: e.gear ?? "",
    notes: e.notes ?? "",
  }));
  const csv = Papa.unparse(rows);
  downloadBlob(csv, "fishbc-logbook.csv", "text/csv");
}

export function exportJson(entries: LogbookEntry[]) {
  const json = JSON.stringify({ version: 1, entries }, null, 2);
  downloadBlob(json, "fishbc-logbook-backup.json", "application/json");
}

export function exportPdf(entries: LogbookEntry[]) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("BC Fishing Logbook", 14, 20);
  doc.setFontSize(10);
  let y = 32;
  for (const e of entries.slice(0, 40)) {
    const line = `${e.date} | ${e.locationText} | ${e.species} x${e.count}`;
    doc.text(line, 14, y);
    y += 7;
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
  }
  doc.save("fishbc-logbook.pdf");
}

function downloadBlob(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportJson(raw: string): LogbookEntry[] {
  const data = JSON.parse(raw) as { entries?: LogbookEntry[] };
  return data.entries ?? (Array.isArray(data) ? data : []);
}

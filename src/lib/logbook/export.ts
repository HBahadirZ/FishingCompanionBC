import Papa from "papaparse";
import { jsPDF } from "jspdf";
import { cmToFt, gToKg, gToLb, type MeasurementUnits } from "@/lib/logbook/units";
import type { LogbookEntry } from "@/lib/types";

export function exportCsv(
  entries: LogbookEntry[],
  units: MeasurementUnits = "imperial",
) {
  const rows = entries.map((e) => {
    if (units === "metric") {
      return {
        date: e.date,
        location: e.locationText,
        water: e.waterBodyName ?? "",
        species: e.species,
        count: e.count,
        lengthCm: e.sizeCm != null ? e.sizeCm.toFixed(1) : "",
        weightKg: e.weightG != null ? gToKg(e.weightG).toFixed(2) : "",
        gear: e.gear ?? "",
        notes: e.notes ?? "",
      };
    }
    return {
      date: e.date,
      location: e.locationText,
      water: e.waterBodyName ?? "",
      species: e.species,
      count: e.count,
      lengthFt: e.sizeCm != null ? cmToFt(e.sizeCm).toFixed(1) : "",
      weightLb: e.weightG != null ? gToLb(e.weightG).toFixed(1) : "",
      gear: e.gear ?? "",
      notes: e.notes ?? "",
    };
  });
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

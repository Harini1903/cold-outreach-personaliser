import { buildSampleCsvContent } from './emailParser';

export function isCsvFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv';
}

export function triggerCsvDownload(
  content: string,
  filename: string
): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadSampleCsv(): void {
  triggerCsvDownload(buildSampleCsvContent(), 'sample_outreach_prospects.csv');
}

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { isCsvFile } from '../utils/csv';
import { validateCsvContent, type CsvValidationResult } from '../utils/emailParser';
import { useNotification } from './useNotification';

export function useCsvAttachment() {
  const { notify } = useNotification();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvValidation, setCsvValidation] = useState<CsvValidationResult | null>(null);
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);

  async function attachCsvFile(file: File) {
    if (!isCsvFile(file)) {
      notify({ type: 'error', title: 'Invalid file', message: 'Please attach a valid .csv file.' });
      return;
    }
    try {
      const validation = validateCsvContent(await file.text());
      setCsvFile(file);
      setCsvValidation(validation);
      if (!validation.valid && validation.error) {
        notify({ type: 'warning', title: 'CSV validation issue', message: validation.error });
      }
    } catch {
      notify({ type: 'error', title: 'File read error', message: 'Unable to read the selected CSV file.' });
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void attachCsvFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingCsv(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void attachCsvFile(file);
  }

  function clearCsvAttachment() {
    setCsvFile(null);
    setCsvValidation(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  return {
    fileInputRef, csvFile, csvValidation, isDraggingCsv,
    openFilePicker: () => fileInputRef.current?.click(),
    handleFileChange,
    handleDragOver: (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setIsDraggingCsv(true); },
    handleDragLeave: (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setIsDraggingCsv(false); },
    handleDrop,
    clearCsvAttachment,
  };
}

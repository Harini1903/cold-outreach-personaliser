import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react';
import LoadingSpinner from '../components/Loading';
import { useNotification } from '../hooks/useNotification';
import { ApiClientError, outreachApi } from '../services/api';
import {
  REQUIRED_CSV_COLUMNS,
  buildSampleCsvContent,
  formatBytes,
  validateCsvContent,
  type CsvValidationResult,
} from '../utils/emailParser';

interface GeneratedBatchResult {
  downloadUrl: string;
  filename: string;
  sizeBytes: number;
}

export default function BulkGeneration() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { notify } = useNotification();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<CsvValidationResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<GeneratedBatchResult | null>(null);

  useEffect(() => {
    return () => {
      if (batchResult?.downloadUrl) {
        URL.revokeObjectURL(batchResult.downloadUrl);
      }
    };
  }, [batchResult]);

  async function processSelectedFile(file: File) {
    setErrorMessage(null);
    if (batchResult?.downloadUrl) {
      URL.revokeObjectURL(batchResult.downloadUrl);
      setBatchResult(null);
    }

    const isCsvName = file.name.toLowerCase().endsWith('.csv');
    const isCsvMime =
      !file.type ||
      file.type === 'text/csv' ||
      file.type === 'application/vnd.ms-excel' ||
      file.type === 'text/plain';

    if (!isCsvName && !isCsvMime) {
      setSelectedFile(null);
      setValidation(null);
      const msg = 'Please select a valid .csv file.';
      setErrorMessage(msg);
      notify({ type: 'error', title: 'Invalid file format', message: msg });
      return;
    }

    try {
      const content = await file.text();
      const result = validateCsvContent(content);
      setSelectedFile(file);
      setValidation(result);

      if (!result.valid && result.error) {
        setErrorMessage(result.error);
        notify({
          type: 'warning',
          title: 'CSV validation issue',
          message: result.error,
        });
      }
    } catch {
      setSelectedFile(null);
      setValidation(null);
      const msg = 'Unable to read the selected CSV file.';
      setErrorMessage(msg);
      notify({ type: 'error', title: 'File read failed', message: msg });
    }
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  }

  function handleClearFile() {
    if (batchResult?.downloadUrl) {
      URL.revokeObjectURL(batchResult.downloadUrl);
    }
    setSelectedFile(null);
    setValidation(null);
    setBatchResult(null);
    setErrorMessage(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleDownloadSampleCsv() {
    const csvContent = buildSampleCsvContent();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'sample_outreach_prospects.csv';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    notify({
      type: 'info',
      title: 'Sample CSV downloaded',
      message: 'Includes all 10 required outreach columns and 2 example rows.',
    });
  }

  async function handleGenerateBulk() {
    if (!selectedFile || !validation?.valid) {
      notify({
        type: 'warning',
        title: 'Valid CSV required',
        message: 'Upload a valid CSV file with all required columns first.',
      });
      return;
    }

    setIsProcessing(true);
    setUploadProgress(0);
    setErrorMessage(null);

    if (batchResult?.downloadUrl) {
      URL.revokeObjectURL(batchResult.downloadUrl);
      setBatchResult(null);
    }

    try {
      const response = await outreachApi.generateBatch(selectedFile, (percent) => {
        setUploadProgress(percent);
      });

      const downloadUrl = URL.createObjectURL(response.blob);
      setBatchResult({
        downloadUrl,
        filename: response.filename,
        sizeBytes: response.blob.size,
      });

      notify({
        type: 'success',
        title: 'Bulk generation complete',
        message: `Your personalized CSV (${response.filename}) is ready to download.`,
      });
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to complete bulk email generation. Please try again.';
      setErrorMessage(message);
      notify({
        type: 'error',
        title: 'Bulk generation failed',
        message,
      });
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            Bulk CSV Email Generation
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Upload a prospect CSV to generate personalized subjects, email bodies, and follow-up messages in a single batch.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadSampleCsv}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="h-4 w-4 text-blue-600" aria-hidden="true" />
          <span>Download Sample CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Upload & Batch Trigger */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/50'
                : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileInputChange}
              className="sr-only"
              id="csv-upload-input"
            />

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Upload className="h-6 w-6" aria-hidden="true" />
            </div>

            <p className="mt-4 font-display text-base font-semibold text-slate-900">
              Drag and drop your prospect CSV here
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Supports UTF-8 CSV files with the 10 required outreach columns
            </p>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
              >
                <FileSpreadsheet className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Browse Files</span>
              </button>
            </div>
          </div>

          {/* Selected File Details */}
          {selectedFile && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-blue-600">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {formatBytes(selectedFile.size)}
                      {validation ? ` · ${validation.rowCount} prospect rows detected` : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClearFile}
                  disabled={isProcessing}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-red-600 disabled:opacity-40 transition-colors"
                  aria-label="Remove uploaded CSV file"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {validation && (
                <div className="mt-3 pt-3 border-t border-slate-200/80 flex items-center gap-2 text-xs">
                  {validation.valid ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span className="font-medium text-emerald-700">
                        All 10 required columns verified and ready for batch generation.
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
                      <span className="font-medium text-red-700">
                        {validation.error}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
              <div>
                <p className="font-medium">CSV processing issue</p>
                <p className="mt-0.5 text-red-800">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Processing Indicator */}
          {isProcessing && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <LoadingSpinner
                  label={
                    uploadProgress < 100
                      ? 'Uploading CSV to backend...'
                      : 'Generating personalized emails for all prospects...'
                  }
                  size="sm"
                />
                <span className="text-xs font-mono tabular-nums text-blue-700">
                  {uploadProgress}% uploaded
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${Math.max(uploadProgress, 8)}%` }}
                />
              </div>
            </div>
          )}

          {/* Download Ready Banner */}
          {batchResult && !isProcessing && (
            <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-emerald-950">
                    Generated CSV ready
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-800 truncate tabular-nums">
                    {batchResult.filename} · {formatBytes(batchResult.sizeBytes)}
                  </p>
                </div>
              </div>

              <a
                href={batchResult.downloadUrl}
                download={batchResult.filename}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download Generated CSV</span>
              </a>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => void handleGenerateBulk()}
              disabled={!selectedFile || !validation?.valid || isProcessing}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>{isProcessing ? 'Generating Bulk Emails...' : 'Generate Bulk Emails'}</span>
            </button>
          </div>
        </section>

        {/* Schema & Output Specification */}
        <aside className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              CSV Format Requirements
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Your input CSV header must contain the following 10 columns so the batch generator can personalize every prospect row.
            </p>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Required Input Columns
            </h4>
            <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {REQUIRED_CSV_COLUMNS.map((col) => {
                const isPresent = validation?.headers.includes(col);
                const isMissing = validation && !isPresent;
                return (
                  <li
                    key={col}
                    className={`font-mono text-xs px-2.5 py-1.5 rounded-md border ${
                      isMissing
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : isPresent
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {col}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Appended Output Columns
            </h4>
            <p className="mt-1.5 text-sm text-slate-600">
              The downloaded CSV retains all original columns and appends:
            </p>
            <ul className="mt-2.5 space-y-1.5 text-xs font-mono text-indigo-700">
              <li>generated_subject</li>
              <li>generated_email</li>
              <li>follow_up_message</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

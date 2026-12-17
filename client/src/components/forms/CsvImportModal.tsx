import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  sampleCsv: string;
  onImport: (csvText: string) => Promise<void>;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  onClose,
  title,
  sampleCsv,
  onImport,
}) => {
  const [csvText, setCsvText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;
    setSubmitting(true);
    try {
      await onImport(csvText);
      setCsvText('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Upload a `.csv` file or paste CSV rows below. First line must include column headers.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-700">
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="Upload CSV file"
            onChange={handleFileChange}
            className="text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100 dark:text-slate-300 dark:file:bg-indigo-950/60 dark:file:text-indigo-300"
          />
          <button
            type="button"
            onClick={() => setCsvText(sampleCsv)}
            className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Load sample CSV
          </button>
        </div>

        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder={sampleCsv}
          aria-label="CSV content"
          className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
        />

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={submitting} disabled={!csvText.trim()}>
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
        </div>
      </form>
    </Modal>
  );
};

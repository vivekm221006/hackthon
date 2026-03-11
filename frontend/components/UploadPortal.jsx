import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';
import { Upload, FileText, CheckCircle, XCircle, Loader2, ChevronDown, ChevronUp, Leaf } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const MOCK_UPLOAD_RESULT = {
  success: true,
  ocr_text: 'Invoice #2024-0892\nElectricity Usage: 9,400 kWh\nNatural Gas: 520 therms\nDiesel (fleet): 1,800 litres\nTotal bill: $4,210.00\nPeriod: June 2024',
  records: [
    { id: Date.now(), source_type: 'electricity', scope: 2, amount: 9400, unit: 'kWh', co2e_kg: 3572, date: new Date().toISOString().split('T')[0] },
    { id: Date.now() + 1, source_type: 'natural_gas', scope: 1, amount: 520, unit: 'therms', co2e_kg: 2758, date: new Date().toISOString().split('T')[0] },
    { id: Date.now() + 2, source_type: 'diesel', scope: 1, amount: 1800, unit: 'litres', co2e_kg: 4806, date: new Date().toISOString().split('T')[0] },
  ],
  total_co2e_kg: 11136,
};

const SOURCE_ICONS = {
  electricity: '⚡',
  natural_gas: '🔥',
  diesel: '🚗',
  air_travel: '✈️',
  supply_chain: '📦',
  waste: '♻️',
  default: '📊',
};

const SCOPE_STYLES = {
  1: 'bg-red-100 text-red-700 border border-red-200',
  2: 'bg-amber-100 text-amber-700 border border-amber-200',
  3: 'bg-blue-100 text-blue-700 border border-blue-200',
};

function UploadStatus({ status, fileName }) {
  const configs = {
    idle: { icon: Upload, color: 'text-emerald-500', bg: 'bg-emerald-50', msg: 'Drop your file here, or click to browse' },
    uploading: { icon: Loader2, color: 'text-blue-500', bg: 'bg-blue-50', msg: 'Uploading document...' },
    processing: { icon: Loader2, color: 'text-violet-500', bg: 'bg-violet-50', msg: 'AI extracting emissions data...' },
    success: { icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50', msg: 'Extraction complete!' },
    error: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', msg: 'Upload failed — showing demo data' },
  };
  const cfg = configs[status] || configs.idle;
  const Icon = cfg.icon;
  const spin = status === 'uploading' || status === 'processing';

  return (
    <div className={`flex flex-col items-center gap-3 py-8 ${cfg.bg} rounded-xl`}>
      <Icon size={48} className={`${cfg.color} ${spin ? 'animate-spin' : ''}`} strokeWidth={1.5} />
      <div className="text-center">
        <p className={`font-semibold ${cfg.color}`}>{cfg.msg}</p>
        {fileName && <p className="text-xs text-gray-500 mt-1">{fileName}</p>}
      </div>
    </div>
  );
}

export default function UploadPortal({ onUploadSuccess }) {
  const [status, setStatus] = useState('idle');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState(null);
  const [ocrExpanded, setOcrExpanded] = useState(false);

  const onDrop = useCallback(async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setFileName(file.name);
    setResult(null);
    setStatus('uploading');

    try {
      const formData = new FormData();
      formData.append('file', file);

      setStatus('uploading');
      const response = await axios.post(`${API_URL}/api/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000,
      });

      setStatus('processing');
      await new Promise((r) => setTimeout(r, 800)); // brief visual pause

      const data = response.data;
      setResult(data);
      setStatus('success');
      if (onUploadSuccess && data.records) {
        onUploadSuccess(data.records);
      }
    } catch {
      // Simulate processing delay then show mock data
      setStatus('processing');
      await new Promise((r) => setTimeout(r, 1200));
      setResult(MOCK_UPLOAD_RESULT);
      setStatus('error');
      if (onUploadSuccess) {
        onUploadSuccess(MOCK_UPLOAD_RESULT.records);
      }
    }
  }, [onUploadSuccess]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'image/*': ['.jpg', '.jpeg', '.png'] },
    maxFiles: 1,
    disabled: status === 'uploading' || status === 'processing',
  });

  const reset = () => {
    setStatus('idle');
    setFileName('');
    setResult(null);
    setOcrExpanded(false);
  };

  const isActive = status !== 'idle' || isDragActive;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Smart Document Upload</h2>
        <p className="text-gray-500 text-sm mt-1">
          Upload utility bills, invoices, or travel records — our AI extracts emission data automatically
        </p>
      </div>

      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`upload-zone rounded-2xl cursor-pointer p-2 ${isDragActive ? 'active' : ''} ${
          status === 'uploading' || status === 'processing' ? 'cursor-not-allowed opacity-80' : ''
        }`}
      >
        <input {...getInputProps()} />
        {status === 'idle' && !isDragActive ? (
          <div className="flex flex-col items-center gap-4 py-12">
            <div className="p-5 bg-emerald-50 rounded-2xl">
              <Upload size={40} className="text-emerald-500" strokeWidth={1.5} />
            </div>
            <div className="text-center">
              <p className="text-base font-semibold text-gray-700">
                Drag &amp; drop a document, or <span className="text-emerald-600 underline underline-offset-2">click to browse</span>
              </p>
              <p className="text-sm text-gray-400 mt-1">Supports PDF, JPG, PNG — max 10MB</p>
            </div>
            <div className="flex gap-2 flex-wrap justify-center">
              {['📄 Utility Bills', '🧾 Invoices', '✈️ Travel Reports', '🏭 Production Logs'].map((tag) => (
                <span key={tag} className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full font-medium">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <UploadStatus status={isDragActive ? 'idle' : status} fileName={fileName} />
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Summary header */}
          <div className={`flex items-center justify-between p-4 rounded-xl ${
            status === 'success' ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200'
          }`}>
            <div className="flex items-center gap-3">
              {status === 'success'
                ? <CheckCircle size={20} className="text-emerald-600" />
                : <XCircle size={20} className="text-amber-600" />}
              <div>
                <p className={`font-semibold text-sm ${status === 'success' ? 'text-emerald-800' : 'text-amber-800'}`}>
                  {status === 'success' ? 'Extraction Successful' : 'Demo Data (API Offline)'}
                </p>
                <p className="text-xs text-gray-500">
                  {result.records?.length} records extracted &bull;{' '}
                  <span className="font-bold">
                    {(result.total_co2e_kg / 1000).toFixed(2)} t CO₂e
                  </span>{' '}
                  total
                </p>
              </div>
            </div>
            <button
              onClick={reset}
              className="text-xs font-medium text-gray-500 hover:text-gray-700 bg-white border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Upload Another
            </button>
          </div>

          {/* OCR text toggle */}
          {result.ocr_text && (
            <div className="glass-card rounded-xl overflow-hidden">
              <button
                onClick={() => setOcrExpanded((v) => !v)}
                className="w-full flex items-center justify-between p-4 text-sm font-semibold text-gray-700 hover:bg-emerald-50/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-emerald-500" />
                  Raw OCR Text
                </div>
                {ocrExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {ocrExpanded && (
                <div className="px-4 pb-4">
                  <pre className="text-xs bg-gray-50 text-gray-600 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap leading-relaxed font-mono border border-gray-100">
                    {result.ocr_text}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* Extracted records table */}
          <div className="glass-card rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                <Leaf size={16} className="text-emerald-500" />
                Extracted Emission Records
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    {['Source', 'Scope', 'Amount', 'Unit', 'CO₂e (kg)', 'Date'].map((h) => (
                      <th key={h} className="text-left py-2.5 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {result.records?.map((rec, i) => (
                    <tr key={rec.id || i} className="hover:bg-emerald-50/20 transition-colors">
                      <td className="py-3 px-4 font-medium text-gray-700">
                        <span className="mr-1.5">{SOURCE_ICONS[rec.source_type] || SOURCE_ICONS.default}</span>
                        <span className="capitalize">{rec.source_type?.replace('_', ' ')}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${SCOPE_STYLES[rec.scope] || SCOPE_STYLES[3]}`}>
                          Scope {rec.scope}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-700">{rec.amount?.toLocaleString()}</td>
                      <td className="py-3 px-4 text-gray-500">{rec.unit}</td>
                      <td className="py-3 px-4 font-bold text-emerald-700">{rec.co2e_kg?.toLocaleString()}</td>
                      <td className="py-3 px-4 text-gray-500">{rec.date}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-emerald-50 border-t-2 border-emerald-200">
                    <td className="py-3 px-4 font-bold text-gray-800" colSpan={4}>Total</td>
                    <td className="py-3 px-4 font-bold text-emerald-700 text-base">
                      {result.total_co2e_kg?.toLocaleString()} kg
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Help text */}
      {!result && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { step: '1', title: 'Upload Document', desc: 'Drop any utility bill, invoice, or travel report in PDF or image format.', icon: '📤' },
            { step: '2', title: 'AI Extraction', desc: 'Tesseract OCR reads the text, Gemini AI identifies emission sources and quantities.', icon: '🤖' },
            { step: '3', title: 'CO₂e Calculated', desc: 'Emissions factors applied automatically — records added to your dashboard.', icon: '📊' },
          ].map((item) => (
            <div key={item.step} className="glass-card rounded-xl p-4 text-center">
              <div className="text-2xl mb-2">{item.icon}</div>
              <div className="text-xs font-bold text-emerald-600 uppercase tracking-wide mb-1">Step {item.step}</div>
              <p className="text-sm font-semibold text-gray-700 mb-1">{item.title}</p>
              <p className="text-xs text-gray-500">{item.desc}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

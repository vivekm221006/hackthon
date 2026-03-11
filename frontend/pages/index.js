import { useState, useEffect } from 'react';
import axios from 'axios';
import { Leaf, BarChart2, Upload, Sliders, Table2, TrendingDown, TrendingUp, Zap, Globe } from 'lucide-react';
import Dashboard from '../components/Dashboard';
import UploadPortal from '../components/UploadPortal';
import SimulationEngine from '../components/SimulationEngine';
import EmissionsTable from '../components/EmissionsTable';
import { mockEmissionsData, mockScopeTotals, mockHistoricalData, mockKPIs } from '../data/mockData';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart2 },
  { id: 'upload', label: 'Upload', icon: Upload },
  { id: 'simulator', label: 'What-If Simulator', icon: Sliders },
  { id: 'records', label: 'Records', icon: Table2 },
];

function KPICard({ icon: Icon, label, value, unit, change, changeLabel, color }) {
  const isPositive = change > 0;
  const isNeutral = change === undefined || change === null;
  return (
    <div className={`glass-card rounded-2xl p-5 flex flex-col gap-2 shadow-sm border-l-4 ${color}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</span>
        <span className={`p-2 rounded-xl ${color.replace('border-', 'bg-').replace('-500', '-100').replace('-600', '-100')}`}>
          <Icon size={18} className={color.replace('border-l-4 border-', 'text-')} />
        </span>
      </div>
      <div className="flex items-end gap-1">
        <span className="text-3xl font-bold text-gray-800">{value}</span>
        <span className="text-sm text-gray-500 mb-1">{unit}</span>
      </div>
      {!isNeutral && (
        <div className={`flex items-center gap-1 text-xs font-medium ${isPositive ? 'text-red-500' : 'text-emerald-600'}`}>
          {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
          <span>{Math.abs(change)}% {changeLabel}</span>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [emissionsData, setEmissionsData] = useState(mockEmissionsData);
  const [scopeTotals, setScopeTotals] = useState(mockScopeTotals);
  const [historicalData, setHistoricalData] = useState(mockHistoricalData);
  const [kpis, setKpis] = useState(mockKPIs);
  const [apiOnline, setApiOnline] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Try to load live data from the API; fall back to mock data on any error
        const res = await axios.get(`${API_URL}/api/mock-data`, { timeout: 3000 });
        const { records, scope_totals } = res.data;
        if (records && records.length > 0) {
          setEmissionsData(records);
        }
        if (scope_totals) {
          setScopeTotals(scope_totals);
          setKpis((prev) => ({
            ...prev,
            total_co2e: scope_totals.total,
            scope1_pct: scope_totals.total > 0
              ? Math.round((scope_totals.scope1 / scope_totals.total) * 1000) / 10
              : prev.scope1_pct,
            scope2_pct: scope_totals.total > 0
              ? Math.round((scope_totals.scope2 / scope_totals.total) * 1000) / 10
              : prev.scope2_pct,
            scope3_pct: scope_totals.total > 0
              ? Math.round((scope_totals.scope3 / scope_totals.total) * 1000) / 10
              : prev.scope3_pct,
          }));
        }
        setApiOnline(true);
      } catch {
        // Silently fall back to mock data
        setApiOnline(false);
      }
    };
    fetchData();
  }, []);

  const handleUploadSuccess = (newRecords) => {
    setEmissionsData((prev) => [...newRecords, ...prev]);
    setActiveTab('records');
  };

  const handleRecordDeleted = (deletedId) => {
    setEmissionsData((prev) => prev.filter((r) => r.id !== deletedId));
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-emerald-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl shadow-md">
                <Leaf size={20} className="text-white" />
              </div>
              <div>
                <span className="text-xl font-extrabold gradient-text tracking-tight">EcoMetrics AI</span>
                <div className="text-[10px] text-gray-400 -mt-0.5 font-medium">Carbon Intelligence Platform</div>
              </div>
            </div>

            {/* Nav */}
            <nav className="hidden md:flex items-center gap-1">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                    activeTab === id
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200'
                      : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </nav>

            {/* Status badge */}
            <div className={`hidden sm:flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full ${
              apiOnline ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}>
              <span className={`w-2 h-2 rounded-full ${apiOnline ? 'bg-emerald-500' : 'bg-amber-500'} animate-pulse`} />
              {apiOnline ? 'Live API' : 'Demo Mode'}
            </div>
          </div>

          {/* Mobile nav */}
          <div className="md:hidden flex gap-1 pb-2 overflow-x-auto">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  activeTab === id
                    ? 'bg-emerald-600 text-white'
                    : 'text-gray-600 bg-gray-100 hover:bg-emerald-50'
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {/* KPI row - always visible */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <KPICard
            icon={Globe}
            label="Total CO₂e"
            value={kpis.total_co2e}
            unit="t CO₂e"
            change={kpis.vs_last_year}
            changeLabel="vs last year"
            color="border-l-4 border-emerald-500"
          />
          <KPICard
            icon={TrendingDown}
            label="YoY Reduction"
            value={Math.abs(kpis.vs_last_year)}
            unit="%"
            color="border-l-4 border-blue-500"
          />
          <KPICard
            icon={Zap}
            label="Scope 2 Share"
            value={kpis.scope2_pct}
            unit="%"
            color="border-l-4 border-amber-500"
          />
          <KPICard
            icon={BarChart2}
            label="Carbon Intensity"
            value={kpis.intensity}
            unit="t/unit"
            color="border-l-4 border-rose-500"
          />
        </div>

        {/* Tab content */}
        {activeTab === 'dashboard' && (
          <Dashboard
            emissionsData={emissionsData}
            scopeTotals={scopeTotals}
            historicalData={historicalData}
            kpis={kpis}
          />
        )}
        {activeTab === 'upload' && (
          <UploadPortal onUploadSuccess={handleUploadSuccess} />
        )}
        {activeTab === 'simulator' && (
          <SimulationEngine initialBaseline={500} />
        )}
        {activeTab === 'records' && (
          <EmissionsTable
            records={emissionsData}
            onRecordDeleted={handleRecordDeleted}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white/60 border-t border-emerald-100 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Leaf size={14} className="text-emerald-500" />
            <span className="font-semibold text-emerald-700">EcoMetrics AI</span>
            <span>&mdash; Carbon Intelligence Platform</span>
          </div>
          <div className="text-xs text-gray-400 flex items-center gap-1.5">
            <span>Powered by</span>
            <span className="font-semibold text-violet-600">Gemini AI</span>
            <span>&amp;</span>
            <span className="font-semibold text-blue-600">Tesseract OCR</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

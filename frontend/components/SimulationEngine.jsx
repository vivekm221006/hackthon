import { useState, useCallback } from 'react';
import axios from 'axios';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { Sliders, Play, TrendingDown, DollarSign, Calendar, Info } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// ── Client-side simulation constants ────────────────────────────────────────
// Annual reduction contribution from each lever (fraction of total baseline)
const EV_REDUCTION_PER_PCT = 0.0018;       // 18% total at 100%
const REMOTE_REDUCTION_PER_DAY = 0.024;   // 12% total at 5 days/wk
const RENEWABLE_REDUCTION_PER_PCT = 0.0022; // 22% total at 100%
const SUPPLY_REDUCTION_PER_PCT = 0.0015;   // 15% total at 100%
const BIZ_AS_USUAL_GROWTH = 0.02;         // 2% annual emissions growth
const CARBON_PRICE_PER_TONNE = 45;        // USD/tonne for savings estimate

function clientSideSimulate({ evAdoption, remoteWork, renewableEnergy, supplyChain, baseline }) {
  const annualReductionRate =
    evAdoption * EV_REDUCTION_PER_PCT +
    remoteWork * REMOTE_REDUCTION_PER_DAY +
    renewableEnergy * RENEWABLE_REDUCTION_PER_PCT +
    supplyChain * SUPPLY_REDUCTION_PER_PCT;

  const trajectory = [];
  let cumulativeSavings = 0;
  let breakevenYear = 5; // default: not reached in window

  for (let year = 1; year <= 5; year++) {
    const projected = baseline * Math.pow(1 - annualReductionRate, year);
    const baselineVal = baseline * Math.pow(1 + BIZ_AS_USUAL_GROWTH, year);
    const yearSavings = (baseline - projected) * CARBON_PRICE_PER_TONNE;
    cumulativeSavings += yearSavings;
    if (cumulativeSavings > 0 && breakevenYear === 5 && year < 5) {
      breakevenYear = year;
    }
    trajectory.push({
      year: `Year ${year}`,
      projected: Math.round(projected * 10) / 10,
      baseline: Math.round(baselineVal * 10) / 10,
    });
  }

  const totalReduction = baseline - trajectory[4].projected;
  return {
    trajectory,
    summary: {
      total_reduction: Math.round(totalReduction * 10) / 10,
      cumulative_savings: Math.round(cumulativeSavings / 1000),
      breakeven_year: breakevenYear,
      reduction_pct: Math.round(annualReductionRate * 100 * 10) / 10,
    },
  };
}

function SliderControl({ label, value, onChange, min, max, step, unit, color, description }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <label className="text-sm font-semibold text-gray-700">{label}</label>
          <div className="group relative">
            <Info size={13} className="text-gray-400 cursor-help" />
            <div className="absolute left-4 -top-1 w-48 bg-gray-800 text-white text-xs rounded-lg p-2 opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
              {description}
            </div>
          </div>
        </div>
        <span className={`text-sm font-bold px-2.5 py-0.5 rounded-full ${color}`}>
          {value}{unit}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-2 rounded-full appearance-none cursor-pointer bg-gray-200 accent-emerald-600"
          style={{
            background: `linear-gradient(to right, #10b981 ${pct}%, #e5e7eb ${pct}%)`,
          }}
        />
      </div>
      <div className="flex justify-between text-[10px] text-gray-400">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}

function ResultCard({ icon: Icon, label, value, unit, color, sub }) {
  return (
    <div className={`glass-card rounded-xl p-4 border-l-4 ${color}`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon size={16} className="text-gray-500" />
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-extrabold text-gray-800">{value}</span>
        <span className="text-sm text-gray-500">{unit}</span>
      </div>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function SimulationEngine({ initialBaseline = 500 }) {
  const [evAdoption, setEvAdoption] = useState(20);
  const [remoteWork, setRemoteWork] = useState(2);
  const [renewableEnergy, setRenewableEnergy] = useState(30);
  const [supplyChain, setSupplyChain] = useState(15);
  const [baseline, setBaseline] = useState(initialBaseline);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const runSimulation = useCallback(async () => {
    setLoading(true);
    // Field names must match the backend SimulationParams model exactly
    const params = {
      ev_fleet_pct: evAdoption,
      remote_work_days: remoteWork,
      renewable_energy_pct: renewableEnergy,
      supply_chain_opt_pct: supplyChain,
      baseline_co2e_tonnes: baseline,
    };

    try {
      const res = await axios.post(`${API_URL}/api/simulate`, params, { timeout: 8000 });
      const data = res.data;
      // Map backend response format to what the display layer expects
      const trajectory = data.year_projections.map((yp) => ({
        year: `Year ${yp.year}`,
        projected: Math.round(yp.co2e_tonnes * 10) / 10,
        baseline: Math.round(baseline * Math.pow(1.02, yp.year) * 10) / 10,
      }));
      const finalYear = data.year_projections[data.year_projections.length - 1];
      // Find the first year where cumulative cost savings are positive
      const breakevenYear = data.year_projections.find((yp) => yp.cost_savings_usd > 0)?.year ?? 5;
      setResults({
        trajectory,
        summary: {
          total_reduction: Math.round((baseline - finalYear.co2e_tonnes) * 10) / 10,
          cumulative_savings: Math.round(data.total_cost_savings_usd / 1000),
          breakeven_year: breakevenYear,
          reduction_pct: Math.round(data.total_reduction_pct * 10) / 10,
        },
      });
    } catch {
      // Client-side fallback
      await new Promise((r) => setTimeout(r, 600));
      const sim = clientSideSimulate({
        evAdoption, remoteWork, renewableEnergy, supplyChain, baseline,
      });
      setResults(sim);
    } finally {
      setLoading(false);
    }
  }, [evAdoption, remoteWork, renewableEnergy, supplyChain, baseline]);

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-emerald-100 rounded-xl shadow-lg p-3 text-sm">
          <p className="font-semibold text-gray-700 mb-2">{label}</p>
          {payload.map((entry) => (
            <div key={entry.name} className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ background: entry.color }} />
              <span className="text-gray-600 capitalize">{entry.name}:</span>
              <span className="font-bold text-gray-800">{entry.value} t</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          🌱 What-If Simulation Engine
        </h2>
        <p className="text-gray-500 text-sm mt-1">
          Model the impact of sustainability initiatives on your carbon footprint over 5 years.
          Adjust the levers below and run a simulation to see projected outcomes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Controls panel */}
        <div className="glass-card rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <Sliders size={18} className="text-emerald-500" />
            <h3 className="text-base font-bold text-gray-800">Sustainability Levers</h3>
          </div>

          <SliderControl
            label="EV Fleet Adoption"
            value={evAdoption}
            onChange={setEvAdoption}
            min={0} max={100} step={5} unit="%"
            color="bg-emerald-100 text-emerald-700"
            description="Percentage of company vehicles converted to electric"
          />

          <SliderControl
            label="Remote Work Days"
            value={remoteWork}
            onChange={setRemoteWork}
            min={0} max={5} step={0.5} unit=" days/wk"
            color="bg-blue-100 text-blue-700"
            description="Average remote working days per week across employees"
          />

          <SliderControl
            label="Renewable Energy Mix"
            value={renewableEnergy}
            onChange={setRenewableEnergy}
            min={0} max={100} step={5} unit="%"
            color="bg-amber-100 text-amber-700"
            description="Percentage of electricity from renewable sources"
          />

          <SliderControl
            label="Supply Chain Optimization"
            value={supplyChain}
            onChange={setSupplyChain}
            min={0} max={100} step={5} unit="%"
            color="bg-violet-100 text-violet-700"
            description="Emissions reduction from supplier engagement and logistics"
          />

          {/* Baseline input */}
          <div className="pt-2 border-t border-gray-100">
            <label className="text-sm font-semibold text-gray-700 block mb-2">
              Baseline CO₂e (tonnes/year)
            </label>
            <input
              type="number"
              value={baseline}
              onChange={(e) => setBaseline(Number(e.target.value))}
              min={1}
              max={100000}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
            />
            <p className="text-xs text-gray-400 mt-1">Your current annual carbon footprint</p>
          </div>

          {/* Run button */}
          <button
            onClick={runSimulation}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-emerald-500 to-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 hover:from-emerald-600 hover:to-emerald-800 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Simulating...
              </>
            ) : (
              <>
                <Play size={16} />
                Run Simulation
              </>
            )}
          </button>
        </div>

        {/* Scenario preview */}
        <div className="glass-card rounded-2xl p-6 shadow-sm">
          <h3 className="text-base font-bold text-gray-800 mb-4">Current Scenario</h3>
          <div className="space-y-3">
            {[
              { label: 'EV Fleet Adoption', value: evAdoption, unit: '%', max: 100, color: 'bg-emerald-500' },
              { label: 'Remote Work', value: remoteWork, unit: ' d/wk', max: 5, color: 'bg-blue-500' },
              { label: 'Renewable Energy', value: renewableEnergy, unit: '%', max: 100, color: 'bg-amber-500' },
              { label: 'Supply Chain', value: supplyChain, unit: '%', max: 100, color: 'bg-violet-500' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="text-xs text-gray-500 w-40 shrink-0">{item.label}</span>
                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${item.color} rounded-full transition-all duration-300`}
                    style={{ width: `${(item.value / item.max) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-gray-700 w-16 text-right">{item.value}{item.unit}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-emerald-50 rounded-xl border border-emerald-100">
            <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-1">Estimated Impact</p>
            <p className="text-sm text-gray-600">
              Combined reduction potential:{' '}
              <span className="font-bold text-emerald-700">
                ~{Math.round(
                  (evAdoption / 100 * 0.18 + (remoteWork / 5) * 0.12 + renewableEnergy / 100 * 0.22 + supplyChain / 100 * 0.15) * 100
                )}%
              </span>{' '}
              annually
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Based on industry average emissions factors per initiative
            </p>
          </div>
        </div>
      </div>

      {/* Results */}
      {results && (
        <div className="space-y-6">
          {/* KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <ResultCard
              icon={TrendingDown}
              label="Total Reduction by Year 5"
              value={results.summary?.total_reduction}
              unit="t CO₂e"
              sub={`${results.summary?.reduction_pct}% annual reduction rate`}
              color="border-emerald-500"
            />
            <ResultCard
              icon={DollarSign}
              label="Cumulative Cost Savings"
              value={`$${results.summary?.cumulative_savings}k`}
              unit=""
              sub="Based on $45/tonne carbon price"
              color="border-blue-500"
            />
            <ResultCard
              icon={Calendar}
              label="Break-even Year"
              value={`Year ${results.summary?.breakeven_year}`}
              unit=""
              sub="Investment recovery point"
              color="border-violet-500"
            />
          </div>

          {/* Line chart */}
          <div className="glass-card rounded-2xl p-6 shadow-sm">
            <div className="mb-4">
              <h3 className="text-base font-bold text-gray-800">5-Year CO₂e Trajectory</h3>
              <p className="text-xs text-gray-500 mt-0.5">Projected vs business-as-usual baseline</p>
            </div>
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={results.trajectory} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0fdf4" />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#6b7280' }} />
                <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} unit="t" />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={(value) => (
                    <span className="text-xs text-gray-600 font-medium capitalize">
                      {value === 'projected' ? '📉 Projected (with initiatives)' : '📈 Business As Usual'}
                    </span>
                  )}
                />
                <ReferenceLine y={baseline} stroke="#e5e7eb" strokeDasharray="4 4" label={{ value: 'Baseline', fill: '#9ca3af', fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  stroke="#ef4444"
                  strokeWidth={2}
                  strokeDasharray="6 3"
                  dot={{ r: 4, fill: '#ef4444' }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="projected"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {!results && (
        <div className="text-center py-12 glass-card rounded-2xl">
          <div className="text-5xl mb-4">🌍</div>
          <p className="text-gray-600 font-semibold">Adjust the sliders and click &quot;Run Simulation&quot;</p>
          <p className="text-gray-400 text-sm mt-1">Your 5-year emissions trajectory will appear here</p>
        </div>
      )}
    </div>
  );
}

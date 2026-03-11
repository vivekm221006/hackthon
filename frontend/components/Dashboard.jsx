import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';
import { TrendingDown, TrendingUp, Zap, Globe, BarChart2 } from 'lucide-react';

const SCOPE_COLORS = {
  scope1: '#ef4444',
  scope2: '#f59e0b',
  scope3: '#3b82f6',
};

const PIE_COLORS = ['#ef4444', '#f59e0b', '#3b82f6'];

function CustomPieLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }) {
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={700}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

function StatCard({ icon: Icon, label, value, unit, sub, subPositive, color }) {
  return (
    <div className={`glass-card rounded-2xl p-5 border-l-4 ${color} shadow-sm`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</span>
        <Icon size={18} className="text-gray-400" />
      </div>
      <div className="flex items-end gap-1">
        <span className="text-3xl font-bold text-gray-800">{value}</span>
        <span className="text-sm text-gray-500 mb-1">{unit}</span>
      </div>
      {sub && (
        <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${subPositive ? 'text-red-500' : 'text-emerald-600'}`}>
          {subPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
          <span>{sub}</span>
        </div>
      )}
    </div>
  );
}

export default function Dashboard({ emissionsData, scopeTotals, historicalData, kpis }) {
  const pieData = [
    { name: 'Scope 1 (Direct)', value: scopeTotals.scope1 },
    { name: 'Scope 2 (Electricity)', value: scopeTotals.scope2 },
    { name: 'Scope 3 (Value Chain)', value: scopeTotals.scope3 },
  ];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-emerald-100 rounded-xl shadow-lg p-3">
          <p className="font-semibold text-gray-700 mb-1">{label}</p>
          {payload.map((entry) => (
            <div key={entry.name} className="flex items-center gap-2 text-sm">
              <span className="w-3 h-3 rounded-full" style={{ background: entry.color }} />
              <span className="text-gray-600">{entry.name}:</span>
              <span className="font-bold text-gray-800">{entry.value.toFixed(1)} t</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const PieTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-emerald-100 rounded-xl shadow-lg p-3 text-sm">
          <p className="font-semibold text-gray-700">{payload[0].name}</p>
          <p className="text-gray-600">{payload[0].value.toFixed(1)} t CO₂e</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8">
      {/* Section header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Emissions Overview</h2>
        <p className="text-gray-500 text-sm mt-1">Real-time carbon footprint analysis across all scopes</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Globe}
          label="Total CO₂e"
          value={kpis.total_co2e}
          unit="t"
          sub={`${Math.abs(kpis.vs_last_year)}% vs last year`}
          subPositive={kpis.vs_last_year > 0}
          color="border-emerald-500"
        />
        <StatCard
          icon={TrendingDown}
          label="Scope 1"
          value={scopeTotals.scope1}
          unit="t"
          sub={`${kpis.scope1_pct}% of total`}
          subPositive={false}
          color="border-red-500"
        />
        <StatCard
          icon={Zap}
          label="Scope 2"
          value={scopeTotals.scope2}
          unit="t"
          sub={`${kpis.scope2_pct}% of total`}
          subPositive={false}
          color="border-amber-500"
        />
        <StatCard
          icon={BarChart2}
          label="Scope 3"
          value={scopeTotals.scope3}
          unit="t"
          sub={`${kpis.scope3_pct}% of total`}
          subPositive={false}
          color="border-blue-500"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart */}
        <div className="glass-card rounded-2xl p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="text-base font-bold text-gray-800">Emissions by Scope</h3>
            <p className="text-xs text-gray-500 mt-0.5">Share of total {kpis.total_co2e} t CO₂e</p>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={CustomPieLabel}
                outerRadius={110}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index]} />
                ))}
              </Pie>
              <Tooltip content={<PieTooltip />} />
              <Legend
                formatter={(value) => (
                  <span className="text-xs text-gray-700 font-medium">{value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Bar Chart */}
        <div className="glass-card rounded-2xl p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="text-base font-bold text-gray-800">Monthly Emissions Trend</h3>
            <p className="text-xs text-gray-500 mt-0.5">Stacked by scope — 12-month view</p>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={historicalData} margin={{ top: 0, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0fdf4" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 10, fill: '#6b7280' }}
                tickFormatter={(v) => v.slice(0, 3)}
              />
              <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} unit="t" />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                formatter={(value) => (
                  <span className="text-xs text-gray-600 font-medium capitalize">{value.replace('scope', 'Scope ')}</span>
                )}
              />
              <Bar dataKey="scope1" name="scope1" stackId="a" fill={SCOPE_COLORS.scope1} radius={[0, 0, 0, 0]} />
              <Bar dataKey="scope2" name="scope2" stackId="a" fill={SCOPE_COLORS.scope2} />
              <Bar dataKey="scope3" name="scope3" stackId="a" fill={SCOPE_COLORS.scope3} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Scope breakdown table */}
      <div className="glass-card rounded-2xl p-6 shadow-sm">
        <h3 className="text-base font-bold text-gray-800 mb-4">Scope Breakdown Summary</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Scope</th>
                <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">CO₂e (t)</th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Share</th>
                <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-40">Contribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {[
                { scope: 'Scope 1', cat: 'Direct (combustion, fleet)', val: scopeTotals.scope1, pct: kpis.scope1_pct, color: 'bg-red-500' },
                { scope: 'Scope 2', cat: 'Indirect (purchased electricity)', val: scopeTotals.scope2, pct: kpis.scope2_pct, color: 'bg-amber-500' },
                { scope: 'Scope 3', cat: 'Value chain (travel, supply)', val: scopeTotals.scope3, pct: kpis.scope3_pct, color: 'bg-blue-500' },
              ].map((row) => (
                <tr key={row.scope} className="hover:bg-emerald-50/30 transition-colors">
                  <td className="py-3 px-3 font-semibold text-gray-700">{row.scope}</td>
                  <td className="py-3 px-3 text-gray-500">{row.cat}</td>
                  <td className="py-3 px-3 text-right font-bold text-gray-800">{row.val.toFixed(1)}</td>
                  <td className="py-3 px-3 text-right text-gray-600">{row.pct}%</td>
                  <td className="py-3 px-3">
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full ${row.color} rounded-full`} style={{ width: `${row.pct}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200 bg-gray-50/50">
                <td className="py-3 px-3 font-bold text-gray-800" colSpan={2}>Total</td>
                <td className="py-3 px-3 text-right font-bold text-emerald-700 text-base">{scopeTotals.total.toFixed(1)}</td>
                <td className="py-3 px-3 text-right font-bold text-gray-700">100%</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

import { useState, useMemo } from 'react';
import axios from 'axios';
import { Trash2, ChevronUp, ChevronDown, Filter, Table2 } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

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

function ScopeFilter({ value, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <Filter size={14} className="text-gray-400" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 text-gray-600 bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
      >
        <option value="all">All Scopes</option>
        <option value="1">Scope 1 Only</option>
        <option value="2">Scope 2 Only</option>
        <option value="3">Scope 3 Only</option>
      </select>
    </div>
  );
}

function SortButton({ field, currentSort, onSort, label }) {
  const isActive = currentSort.field === field;
  return (
    <button
      onClick={() => onSort(field)}
      className="flex items-center gap-1 group"
    >
      <span>{label}</span>
      <span className="text-gray-400 group-hover:text-gray-600">
        {isActive ? (
          currentSort.dir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />
        ) : (
          <ChevronDown size={13} className="opacity-40" />
        )}
      </span>
    </button>
  );
}

export default function EmissionsTable({ records = [], onRecordDeleted }) {
  const [scopeFilter, setScopeFilter] = useState('all');
  const [sort, setSort] = useState({ field: 'date', dir: 'desc' });
  const [deletingId, setDeletingId] = useState(null);

  const handleSort = (field) => {
    setSort((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { field, dir: 'desc' }
    );
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await axios.delete(`${API_URL}/api/emissions/${id}`, { timeout: 3000 });
    } catch {
      // Continue with local delete even if API fails
    } finally {
      setDeletingId(null);
      if (onRecordDeleted) onRecordDeleted(id);
    }
  };

  const filtered = useMemo(() => {
    let data = scopeFilter === 'all' ? records : records.filter((r) => String(r.scope) === scopeFilter);

    return [...data].sort((a, b) => {
      let av = a[sort.field];
      let bv = b[sort.field];
      if (sort.field === 'co2e_kg' || sort.field === 'amount' || sort.field === 'scope') {
        av = Number(av);
        bv = Number(bv);
      }
      if (av < bv) return sort.dir === 'asc' ? -1 : 1;
      if (av > bv) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [records, scopeFilter, sort]);

  const totals = useMemo(() => ({
    co2e_kg: filtered.reduce((acc, r) => acc + (r.co2e_kg || 0), 0),
    count: filtered.length,
  }), [filtered]);

  const scopeCounts = useMemo(() => ({
    1: records.filter((r) => r.scope === 1).length,
    2: records.filter((r) => r.scope === 2).length,
    3: records.filter((r) => r.scope === 3).length,
  }), [records]);

  const COLUMNS = [
    { field: 'source_type', label: 'Source Type', sortable: false },
    { field: 'scope', label: 'Scope', sortable: true },
    { field: 'amount', label: 'Amount', sortable: true },
    { field: 'unit', label: 'Unit', sortable: false },
    { field: 'co2e_kg', label: 'CO₂e (kg)', sortable: true },
    { field: 'date', label: 'Date', sortable: true },
    { field: 'actions', label: 'Actions', sortable: false },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Table2 size={24} className="text-emerald-500" />
            Emission Records
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            {records.length} total records &bull; {(totals.co2e_kg / 1000).toFixed(2)} t CO₂e
          </p>
        </div>
        <ScopeFilter value={scopeFilter} onChange={setScopeFilter} />
      </div>

      {/* Scope summary pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { scope: 1, label: 'Scope 1 — Direct', style: 'bg-red-100 text-red-700 border-red-200' },
          { scope: 2, label: 'Scope 2 — Electricity', style: 'bg-amber-100 text-amber-700 border-amber-200' },
          { scope: 3, label: 'Scope 3 — Value Chain', style: 'bg-blue-100 text-blue-700 border-blue-200' },
        ].map(({ scope, label, style }) => (
          <button
            key={scope}
            onClick={() => setScopeFilter(scopeFilter === String(scope) ? 'all' : String(scope))}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border cursor-pointer transition-all ${style} ${
              scopeFilter === String(scope) ? 'ring-2 ring-offset-1 ring-current' : 'opacity-80 hover:opacity-100'
            }`}
          >
            {label}
            <span className="bg-white/60 px-1.5 py-0.5 rounded-full text-[10px] font-bold">
              {scopeCounts[scope]}
            </span>
          </button>
        ))}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="glass-card rounded-2xl py-20 text-center">
          <div className="text-5xl mb-4">🌱</div>
          <p className="text-gray-600 font-semibold text-lg">No emission records found</p>
          <p className="text-gray-400 text-sm mt-1">Upload documents to see emission records here</p>
        </div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {COLUMNS.map(({ field, label, sortable }) => (
                    <th
                      key={field}
                      className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap"
                    >
                      {sortable ? (
                        <SortButton field={field} currentSort={sort} onSort={handleSort} label={label} />
                      ) : (
                        label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((record) => (
                  <tr
                    key={record.id}
                    className="hover:bg-emerald-50/30 transition-colors group"
                  >
                    {/* Source */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{SOURCE_ICONS[record.source_type] || SOURCE_ICONS.default}</span>
                        <div>
                          <span className="font-medium text-gray-700 capitalize">
                            {record.source_type?.replace(/_/g, ' ')}
                          </span>
                          {record.description && (
                            <p className="text-[10px] text-gray-400 truncate max-w-[160px]">{record.description}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Scope */}
                    <td className="py-3 px-4">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${SCOPE_STYLES[record.scope] || SCOPE_STYLES[3]}`}>
                        Scope {record.scope}
                      </span>
                    </td>

                    {/* Amount */}
                    <td className="py-3 px-4 text-gray-700 font-medium">
                      {record.amount?.toLocaleString()}
                    </td>

                    {/* Unit */}
                    <td className="py-3 px-4 text-gray-500">{record.unit}</td>

                    {/* CO2e */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-700">{record.co2e_kg?.toLocaleString()}</span>
                        <div className="h-1.5 w-16 bg-gray-100 rounded-full overflow-hidden hidden sm:block">
                          <div
                            className="h-full bg-emerald-400 rounded-full"
                            style={{
                              width: `${Math.min(100, (record.co2e_kg / 30000) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 text-gray-500 tabular-nums">{record.date}</td>

                    {/* Actions */}
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleDelete(record.id)}
                        disabled={deletingId === record.id}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                        title="Delete record"
                      >
                        {deletingId === record.id ? (
                          <span className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin block" />
                        ) : (
                          <Trash2 size={15} />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-emerald-50/60 border-t-2 border-emerald-200 font-semibold">
                  <td className="py-3 px-4 text-gray-700 font-bold" colSpan={4}>
                    Total ({totals.count} records)
                  </td>
                  <td className="py-3 px-4">
                    <div>
                      <span className="font-extrabold text-emerald-700 text-base">
                        {totals.co2e_kg.toLocaleString()} kg
                      </span>
                      <span className="text-gray-500 text-xs ml-1.5">
                        ({(totals.co2e_kg / 1000).toFixed(2)} t)
                      </span>
                    </div>
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

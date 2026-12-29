import { useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { SeatingZone, TableStatus } from '../types';

type ZoneFilter = 'all' | SeatingZone;

const ZONE_FILTERS: { id: ZoneFilter; label: string }[] = [
  { id: 'all', label: 'All Zones' },
  { id: 'Courtyard', label: 'Courtyard' },
  { id: 'Main Dining', label: 'Main Dining' },
  { id: 'Tandoor Counter', label: 'Tandoor Counter' },
];

function getStatusPillClass(status: TableStatus): string {
  switch (status) {
    case 'Available':
      return 'bg-light-secondary-container text-light-on-secondary-container';
    case 'Rush':
      return 'bg-light-error-container text-light-on-error-container';
    case 'Check Dropped':
      return 'bg-light-tertiary-container text-light-on-tertiary-container';
    case 'Reserved':
      return 'bg-light-surface-container text-light-on-surface';
    default:
      return 'bg-light-surface-variant text-light-on-surface-variant';
  }
}

export function FloorPlanView() {
  const { tables, reservations, updateTableStatus, seatReservation, showToast } = useStore();
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('all');
  const [selectedTableId, setSelectedTableId] = useState<string>('t12');

  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? tables[0];

  const visibleTables = useMemo(() => {
    if (zoneFilter === 'all') return tables;
    return tables.filter((t) => t.zone === zoneFilter);
  }, [tables, zoneFilter]);

  const occupiedCount = useMemo(
    () =>
      tables.filter((t) => t.status === 'Occupied' || t.status === 'Rush' || t.status === 'Check Dropped')
        .length,
    [tables]
  );

  const upcomingCount = useMemo(
    () => reservations.filter((r) => !r.seated).length,
    [reservations]
  );

  const handleStatusChange = (status: TableStatus) => {
    updateTableStatus(selectedTable.id, status);
    showToast(`${selectedTable.name} marked as ${status}.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Page Header & Top KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-3xl font-semibold text-light-on-surface">
            Floor &amp; Table Management
          </h1>
          <span className="text-sm text-light-on-surface-variant">
            Dinner Service · Monday, Dec 28 · 7:45 PM
          </span>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Occupied</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              {occupiedCount} / {tables.length} tables
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Covers Tonight</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              62 guests
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Avg Turn</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              68 min
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Upcoming</span>
            <span className="font-mono text-base font-semibold text-light-primary tabular-nums">
              {upcomingCount} {upcomingCount === 1 ? 'party' : 'parties'}
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Zone Filters & 3-Column Table Grid */}
        <section aria-label="Dining room floor plan" className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by zone">
            {ZONE_FILTERS.map((z) => {
              const active = zoneFilter === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setZoneFilter(z.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    active
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  {z.id === 'all' ? `${z.label} (${tables.length})` : z.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
            {visibleTables.map((table) => {
              const selected = table.id === selectedTable.id;
              const isRush = table.status === 'Rush';
              return (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => setSelectedTableId(table.id)}
                  className={`text-left h-full rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm flex flex-col justify-between gap-3 transition-colors ${
                    selected
                      ? 'border-2 border-light-primary'
                      : isRush
                      ? 'border border-light-error/45 hover:bg-light-surface-container-low'
                      : 'border border-light-outline-variant/40 hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
                      {table.name}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${getStatusPillClass(
                        table.status
                      )}`}
                    >
                      {table.status === 'Check Dropped' ? 'Check' : table.status}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm text-light-on-surface-variant">
                      {table.zone} · {table.seats} seats
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isRush
                          ? 'text-light-error'
                          : selected
                          ? 'text-light-primary'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {table.ticketId
                        ? `${table.ticketId}${table.elapsed ? ` · ${table.elapsed}` : ''}`
                        : table.amount
                        ? `₹${table.amount.toLocaleString('en-IN')} · Paying`
                        : table.server
                        ? `${table.elapsed ?? ''} · Server: ${table.server}`
                        : table.status === 'Reserved'
                        ? table.meta.replace('Reserved ', '')
                        : 'No active ticket'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Selected Table Inspector & Upcoming Arrivals */}
        <aside aria-label="Table inspector and reservations" className="lg:col-span-4 flex flex-col gap-4">
          {/* Inspector */}
          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-md border border-light-outline-variant/40 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-2xl font-semibold text-light-on-surface tabular-nums">
                  {selectedTable.name}
                </h2>
                <span className="text-xs font-semibold text-light-on-surface-variant">
                  {selectedTable.zone} · {selectedTable.seats} seats
                </span>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${getStatusPillClass(
                  selectedTable.status
                )}`}
              >
                {selectedTable.status}
              </span>
            </div>

            <p className="text-sm text-light-on-surface-variant">{selectedTable.meta}</p>

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-light-outline-variant/30">
              <button
                type="button"
                onClick={() => handleStatusChange('Check Dropped')}
                className="rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant py-2 px-3 text-xs font-semibold hover:bg-light-surface-container transition-colors"
              >
                Drop Check
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange('Available')}
                className="rounded-full bg-light-primary text-light-on-primary py-2 px-3 text-xs font-semibold shadow-sm hover:bg-light-primary-container transition-colors"
              >
                Clear Table
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange('Occupied')}
                className="rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant py-2 px-3 text-xs font-semibold hover:bg-light-surface-container transition-colors"
              >
                Mark Seated
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange('Rush')}
                className="rounded-full bg-light-error-container text-light-on-error-container py-2 px-3 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Flag Rush
              </button>
            </div>
          </div>

          {/* Upcoming Reservations */}
          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-sm border border-light-outline-variant/40 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-light-on-surface">Upcoming Arrivals</h2>
              <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                {reservations.length} tonight
              </span>
            </div>

            <div className="flex flex-col divide-y divide-light-outline-variant/30">
              {reservations.map((res, idx) => (
                <div key={res.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold text-light-on-surface truncate">
                      {res.guestName} · {res.partySize} guests
                    </span>
                    <span className="font-mono text-xs text-light-on-surface-variant tabular-nums truncate">
                      {res.time} · {res.zone} · {res.assignedTable ?? 'TBD'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={res.seated}
                    onClick={() => {
                      seatReservation(res.id);
                      showToast(`${res.guestName} seated at ${res.assignedTable ?? res.zone}.`);
                    }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      res.seated
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : idx === 0
                        ? 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                        : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {res.seated ? 'Seated' : idx === 2 ? `Assign ${res.assignedTable ?? 'T9'}` : 'Seat Party'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

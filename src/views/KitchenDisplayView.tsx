import { Check, CheckCheck, CheckCircle2, Circle, Play, RotateCcw, Utensils } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { KitchenStation } from '../types';

type StationFilter = 'all' | KitchenStation;

const STATION_FILTERS: { id: StationFilter; label: string }[] = [
  { id: 'all', label: 'All Stations' },
  { id: 'Tandoor & Grill', label: 'Tandoor & Grill' },
  { id: 'Curry & Handi', label: 'Curry & Handi' },
  { id: 'Mithai', label: 'Mithai' },
];

export function KitchenDisplayView() {
  const { tickets, toggleTicketItemReady, startTicketPrep, bumpTicket, recallTicket } = useStore();
  const [stationFilter, setStationFilter] = useState<StationFilter>('all');

  const activeCount = useMemo(() => tickets.filter((t) => !t.bumped).length, [tickets]);
  const rushCount = useMemo(
    () => tickets.filter((t) => !t.bumped && t.priority === 'rush').length,
    [tickets]
  );

  const visibleTickets = useMemo(() => {
    if (stationFilter === 'all') return tickets;
    return tickets.filter((t) => t.items.some((it) => it.station === stationFilter));
  }, [tickets, stationFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Expo Header & Live Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-light-outline-variant/35">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm shrink-0">
            <Utensils className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <h1 className="font-headline text-2xl font-semibold text-light-on-surface">
              DineDesk Kitchen
            </h1>
            <span className="text-xs font-semibold text-light-on-surface-variant">
              Saffron &amp; Tandoor · Expo
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-full bg-light-surface-container px-4 py-1.5 flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-light-on-surface-variant">Active:</span>
            <span className="font-mono font-semibold text-light-on-surface tabular-nums">
              {activeCount}
            </span>
          </div>
          <div className="rounded-full bg-light-surface-container px-4 py-1.5 flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-light-on-surface-variant">Avg Prep:</span>
            <span className="font-mono font-semibold text-light-on-surface tabular-nums">14m</span>
          </div>
          <div className="rounded-full bg-light-error-container text-light-on-error-container px-4 py-1.5 text-xs font-semibold tabular-nums">
            {rushCount} Rush
          </div>
        </div>
      </div>

      {/* Station Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kitchen stations">
          {STATION_FILTERS.map((s) => {
            const active = stationFilter === s.id;
            const count =
              s.id === 'all'
                ? tickets.length
                : tickets.filter((t) => t.items.some((i) => i.station === s.id)).length;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStationFilter(s.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                {s.id === 'all' ? `${s.label} (${count})` : s.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
          7:42 PM · Dinner Service
        </span>
      </div>

      {/* 2-Column Ticket Grid */}
      <section aria-label="Incoming order tickets" className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {visibleTickets.map((ticket) => {
          const isRush = ticket.priority === 'rush' && !ticket.bumped;
          const isNew = ticket.priority === 'new' && !ticket.bumped;
          const totalQty = ticket.items.reduce((sum, i) => sum + i.qty, 0);

          return (
            <article
              key={ticket.id}
              className={`h-full rounded-[20px] bg-light-surface-container-lowest p-5 shadow-sm flex flex-col justify-between gap-4 transition-opacity ${
                isRush ? 'border border-light-error/45' : 'border border-light-outline-variant/40'
              } ${ticket.bumped ? 'opacity-60' : ''}`}
            >
              <div className="flex flex-col gap-3">
                <header className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant/30">
                  <div className="flex flex-col min-w-0">
                    <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
                      {ticket.id} · {ticket.tableLabel}
                    </span>
                    <span
                      className={`text-xs font-semibold truncate ${
                        isRush ? 'text-light-error' : 'text-light-on-surface-variant'
                      }`}
                    >
                      {isRush ? `Rush · ${ticket.zoneOrMeta}` : `${ticket.serviceMode} · ${ticket.zoneOrMeta}`}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-mono text-xs font-semibold tabular-nums shrink-0 ${
                      isRush
                        ? 'bg-light-error-container text-light-on-error-container'
                        : isNew
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'bg-light-surface-variant text-light-on-surface-variant'
                    }`}
                  >
                    {ticket.elapsed}
                  </span>
                </header>

                <ul className="flex flex-col gap-2.5">
                  {ticket.items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={ticket.bumped}
                        onClick={() => toggleTicketItemReady(ticket.id, item.id)}
                        className="w-full text-left flex items-start gap-2.5 rounded-xl p-1.5 -mx-1.5 hover:bg-light-surface-container-low transition-colors disabled:pointer-events-none"
                      >
                        {item.ready ? (
                          <CheckCircle2
                            className="w-4 h-4 text-light-secondary mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-4 h-4 text-light-primary mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <div className="flex flex-col min-w-0">
                          <span
                            className={`text-sm font-semibold ${
                              item.ready
                                ? 'text-light-on-surface-variant line-through'
                                : 'text-light-on-surface'
                            }`}
                          >
                            {item.qty}× {item.name}
                          </span>
                          <span
                            className={`text-xs ${
                              item.ready
                                ? 'font-semibold text-light-secondary'
                                : 'text-light-on-surface-variant'
                            }`}
                          >
                            {item.note
                              ? `Note: ${item.note}`
                              : `${item.station}${item.ready ? ' · Ready' : ''}`}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <footer className="pt-3 border-t border-light-outline-variant/30 flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    isRush ? 'text-light-error' : 'text-light-on-surface-variant'
                  }`}
                >
                  {totalQty} {totalQty === 1 ? 'item' : 'items'} · {ticket.statusLabel}
                </span>

                {ticket.bumped ? (
                  <button
                    type="button"
                    onClick={() => recallTicket(ticket.id)}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-light-surface-container text-light-on-surface px-3.5 py-2 text-xs font-semibold hover:bg-light-surface-container-high transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bumped · Undo</span>
                  </button>
                ) : !ticket.started ? (
                  <button
                    type="button"
                    onClick={() => startTicketPrep(ticket.id)}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant px-4 py-2 text-xs font-semibold hover:bg-light-surface-container transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Start Prep</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => bumpTicket(ticket.id)}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-4 py-2 text-xs font-semibold shadow-sm hover:bg-light-primary-container transition-colors"
                  >
                    {ticket.items.every((i) => i.ready) ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Bump to Expo</span>
                  </button>
                )}
              </footer>
            </article>
          );
        })}
      </section>
    </div>
  );
}

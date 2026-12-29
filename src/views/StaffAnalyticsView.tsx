import { useMemo, useState } from 'react';
import { DishImage } from '../components/DishImage';
import { useStore } from '../context/StoreContext';
import { ANALYTICS_DATA, fmtINR } from '../data/seed';

type RangeKey = 'today' | 'week' | 'month';

export function StaffAnalyticsView() {
  const { dishes } = useStore();
  const [range, setRange] = useState<RangeKey>('today');
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  const data = ANALYTICS_DATA[range];
  const maxBar = useMemo(() => Math.max(...data.bars.map((b) => b.value)), [data.bars]);

  const topDishes = useMemo(() => {
    return [...dishes]
      .sort((a, b) => b.ordersToday * b.price - a.ordersToday * a.price)
      .slice(0, 4);
  }, [dishes]);

  const rangeMultiplier = range === 'today' ? 1 : range === 'week' ? 7 : 28;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Header & Timeframe Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-3xl font-semibold text-light-on-surface">
            Staff Analytics &amp; Sales Summary
          </h1>
          <span className="text-sm text-light-on-surface-variant">
            Saffron &amp; Tandoor · Live Service Performance · INR (₹)
          </span>
        </div>

        <div
          className="flex items-center gap-1 bg-light-surface-container-low p-1 rounded-full border border-light-outline-variant/40"
          role="group"
          aria-label="Timeframe"
        >
          {([
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
          ] as { id: RangeKey; label: string }[]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                range === opt.id
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section
        aria-label="Key performance metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex flex-col gap-1">
          <span className="text-xs font-semibold text-light-on-surface-variant">Gross Revenue</span>
          <span className="font-mono text-3xl font-semibold text-light-on-surface tabular-nums">
            {data.revenue}
          </span>
          <span className="text-xs font-semibold text-light-secondary">{data.revenueSub}</span>
        </div>

        <div className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex flex-col gap-1">
          <span className="text-xs font-semibold text-light-on-surface-variant">Total Orders</span>
          <span className="font-mono text-3xl font-semibold text-light-on-surface tabular-nums">
            {data.orders}
          </span>
          <span className="text-xs font-semibold text-light-on-surface-variant">{data.ordersSub}</span>
        </div>

        <div className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex flex-col gap-1">
          <span className="text-xs font-semibold text-light-on-surface-variant">Avg Ticket</span>
          <span className="font-mono text-3xl font-semibold text-light-on-surface tabular-nums">
            {data.ticket}
          </span>
          <span className="text-xs font-semibold text-light-on-surface-variant">Incl. 5% GST &amp; tip</span>
        </div>

        <div className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex flex-col gap-1">
          <span className="text-xs font-semibold text-light-on-surface-variant">Avg Kitchen Prep</span>
          <span className="font-mono text-3xl font-semibold text-light-primary tabular-nums">
            {data.prep}
          </span>
          <span className="text-xs font-semibold text-light-secondary">{data.prepSub}</span>
        </div>
      </section>

      {/* 2-Column Analytics Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Hourly Revenue Bar Chart */}
          <section
            aria-label="Hourly revenue"
            className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-sm border border-light-outline-variant/40 flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-light-on-surface">Service Revenue by Hour</h2>
                <span className="text-sm text-light-on-surface-variant">{data.peakNote}</span>
              </div>
              <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-3 py-1 text-xs font-semibold tabular-nums">
                {data.peakLabel}
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-48 pt-6">
              {data.bars.map((bar) => {
                const pct = Math.max(18, Math.round((bar.value / maxBar) * 100));
                const isHovered = hoveredBar === bar.label;
                const fillClass =
                  bar.tone === 'primary'
                    ? 'bg-light-primary'
                    : bar.tone === 'secondary'
                    ? 'bg-light-secondary'
                    : 'bg-light-surface-container-high';
                return (
                  <button
                    key={bar.label}
                    type="button"
                    onMouseEnter={() => setHoveredBar(bar.label)}
                    onMouseLeave={() => setHoveredBar(null)}
                    onFocus={() => setHoveredBar(bar.label)}
                    onBlur={() => setHoveredBar(null)}
                    className="flex flex-col items-center gap-1.5 h-full justify-end focus:outline-none group"
                  >
                    <span
                      className={`font-mono text-xs tabular-nums transition-colors ${
                        bar.tone === 'primary' || isHovered
                          ? 'text-light-primary font-semibold'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {bar.text}
                    </span>
                    <div className="w-full h-32 flex items-end">
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t-lg transition-transform duration-150 group-hover:scale-y-[1.03] origin-bottom ${fillClass}`}
                      />
                    </div>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        bar.tone === 'primary'
                          ? 'text-light-on-surface font-semibold'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {bar.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Top-Selling Dishes */}
          <section
            aria-label="Top selling Indian dishes"
            className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-sm border border-light-outline-variant/40 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-light-on-surface">Top-Selling Dishes</h2>
              <span className="text-xs font-semibold text-light-on-surface-variant">
                By INR revenue
              </span>
            </div>

            <div className="flex flex-col divide-y divide-light-outline-variant/30">
              {topDishes.map((dish) => {
                const orders = dish.ordersToday * rangeMultiplier;
                const revenue = orders * dish.price;
                return (
                  <div key={dish.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <DishImage src={dish.image} alt={dish.name} className="w-12 h-12 rounded-xl" />
                      <div className="min-w-0 flex flex-col">
                        <span className="text-sm sm:text-base font-semibold text-light-on-surface truncate">
                          {dish.name}
                        </span>
                        <span className="text-xs sm:text-sm text-light-on-surface-variant tabular-nums">
                          {orders.toLocaleString('en-IN')} orders · {dish.category}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-sm sm:text-base font-semibold text-light-on-surface tabular-nums shrink-0">
                      {fmtINR(revenue)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Station Prep & Payment Mix */}
        <aside aria-label="Kitchen and payment breakdown" className="lg:col-span-4 flex flex-col gap-4">
          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-sm border border-light-outline-variant/40 flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-light-on-surface">Kitchen Station Prep</h2>

            <div className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-light-on-surface">Tandoor &amp; Grill</span>
                  <span className="font-mono text-sm font-medium text-light-secondary tabular-nums">
                    11 min
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div className="h-full rounded-full bg-light-secondary w-3/5" />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-light-on-surface">Curry &amp; Handi</span>
                  <span className="font-mono text-sm font-medium text-light-primary tabular-nums">
                    16 min
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div className="h-full rounded-full bg-light-primary w-4/5" />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-light-on-surface">Mithai</span>
                  <span className="font-mono text-sm font-medium text-light-secondary tabular-nums">
                    6 min
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div className="h-full rounded-full bg-light-secondary w-1/3" />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-sm border border-light-outline-variant/40 flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-light-on-surface">Payment Mix</h2>

            <div className="flex flex-col divide-y divide-light-outline-variant/30">
              {data.payments.map((pm) => (
                <div key={pm.label} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-light-on-surface">{pm.label}</span>
                    <span className="text-xs text-light-on-surface-variant">{pm.share}</span>
                  </div>
                  <span className="font-mono text-sm font-medium text-light-on-surface tabular-nums">
                    {pm.amount}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

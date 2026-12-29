import { BellRing, Check, CheckCircle2, ChefHat, ConciergeBell, Plus, Table2 } from 'lucide-react';
import { useState } from 'react';
import { DishImage } from '../components/DishImage';
import { useStore } from '../context/StoreContext';
import { fmtINR } from '../data/seed';

export function OrderStatusView() {
  const { activeOrder, dishes, tickets, billing, setRoute } = useStore();
  const [serverPinged, setServerPinged] = useState(false);

  const matchingTicket = tickets.find((t) => t.id === activeOrder.ticketId);
  const allReady = matchingTicket ? matchingTicket.bumped || matchingTicket.items.every((i) => i.ready) : false;

  const subtotal = activeOrder.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const gst = Math.round(subtotal * billing.gstRate);
  const tip = Math.round(subtotal * activeOrder.tipRate);
  const total = subtotal + gst + tip;

  const heading = allReady ? 'Ready for Service' : 'Preparing in Kitchen';

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Live Status Hero Card */}
      <section
        aria-label="Order progress"
        className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-md border border-light-outline-variant/40 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-xs font-medium text-light-on-surface-variant tabular-nums">
              Ticket {activeOrder.ticketId} · {activeOrder.serviceMode}
            </span>
            <h1 className="font-headline text-2xl font-semibold text-light-on-surface">
              {heading}
            </h1>
          </div>
          <div className="rounded-2xl bg-light-surface-container-low px-3.5 py-2 flex flex-col items-end shrink-0">
            <span className="text-[11px] font-semibold text-light-on-surface-variant">Est. Ready</span>
            <span className="font-mono text-base font-semibold text-light-primary tabular-nums">
              {allReady ? 'Now' : `${activeOrder.estReadyMin} min`}
            </span>
          </div>
        </div>

        {/* 4-Step Vertical Progress Tracker */}
        <ol className="flex flex-col gap-3 pt-1">
          <li className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center shrink-0">
              <Check className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex-1 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-light-on-surface">Order Received</span>
              <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                {activeOrder.placedAt}
              </span>
            </div>
          </li>

          <li className="flex items-center gap-3">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                allReady
                  ? 'bg-light-secondary text-light-on-secondary'
                  : 'bg-light-primary text-light-on-primary'
              }`}
            >
              {allReady ? <Check className="w-4 h-4" aria-hidden="true" /> : <ChefHat className="w-4 h-4" aria-hidden="true" />}
            </span>
            <div className="flex-1 flex items-center justify-between gap-2">
              <span
                className={`text-sm font-semibold ${
                  allReady ? 'text-light-on-surface' : 'text-light-primary'
                }`}
              >
                Cooking at Tandoor &amp; Curry
              </span>
              <span
                className={`text-xs font-semibold ${
                  allReady ? 'text-light-secondary' : 'text-light-primary'
                }`}
              >
                {allReady ? 'Completed' : 'In Progress'}
              </span>
            </div>
          </li>

          <li className="flex items-center gap-3">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                allReady
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container text-light-on-surface-variant'
              }`}
            >
              <ConciergeBell className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex-1 flex items-center justify-between gap-2">
              <span className={`text-sm ${allReady ? 'font-semibold text-light-primary' : 'text-light-on-surface-variant'}`}>
                Plating &amp; Quality Check
              </span>
              <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                {allReady ? 'Ready' : activeOrder.estPlatingTime}
              </span>
            </div>
          </li>

          <li className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-light-surface-container text-light-on-surface-variant flex items-center justify-center shrink-0">
              <Table2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex-1 flex items-center justify-between gap-2">
              <span className="text-sm text-light-on-surface-variant">
                Served at {activeOrder.tableName}
              </span>
              <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                {activeOrder.estServedTime}
              </span>
            </div>
          </li>
        </ol>
      </section>

      {/* Your Dishes */}
      <section aria-label="Dish status" className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-light-on-surface">Your Dishes</h2>
        {activeOrder.items.map((item, idx) => {
          const dish = dishes.find((d) => d.id === item.dishId);
          const ticketItem = matchingTicket?.items.find((ti) => ti.dishId === item.dishId);
          const isReady = matchingTicket?.bumped || ticketItem?.ready;
          return (
            <article
              key={`${item.dishId}-${idx}`}
              className="rounded-[20px] bg-light-surface-container-lowest p-3.5 shadow-sm border border-light-outline-variant/40 flex items-center gap-3"
            >
              <DishImage
                src={dish?.image ?? ''}
                alt={item.name}
                className="w-16 h-16 rounded-xl"
              />
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-light-on-surface truncate">
                    {item.qty}× {item.name}
                  </h3>
                  <span className="font-mono text-xs font-medium text-light-on-surface tabular-nums shrink-0">
                    {fmtINR(item.price * item.qty)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-light-on-surface-variant">{item.station}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      isReady
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'bg-light-surface-variant text-light-on-surface-variant'
                    }`}
                  >
                    {isReady ? 'Ready for runner' : 'Simmering · 8m'}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Receipt Summary */}
      <section
        aria-label="Payment receipt"
        className="rounded-[20px] bg-light-surface-container-low p-4 border border-light-outline-variant/40 flex flex-col gap-1.5"
      >
        <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant/30">
          <span className="text-base font-semibold text-light-on-surface">Payment Summary</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              activeOrder.paid
                ? 'bg-light-secondary-container text-light-on-secondary-container'
                : 'bg-light-surface-variant text-light-on-surface-variant'
            }`}
          >
            {activeOrder.paid ? `Paid · ${activeOrder.paymentMethod}` : 'Due at Table'}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-light-on-surface-variant">Subtotal</span>
          <span className="font-mono text-light-on-surface tabular-nums">{fmtINR(subtotal)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-light-on-surface-variant">GST ({Math.round(billing.gstRate * 100)}%)</span>
          <span className="font-mono text-light-on-surface tabular-nums">{fmtINR(gst)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-light-on-surface-variant">Tip ({Math.round(activeOrder.tipRate * 100)}%)</span>
          <span className="font-mono text-light-on-surface tabular-nums">{fmtINR(tip)}</span>
        </div>
        <div className="flex items-baseline justify-between pt-2 border-t border-light-outline-variant/30">
          <span className="text-base font-semibold text-light-on-surface">
            {activeOrder.paid ? 'Total Paid' : 'Total Due'}
          </span>
          <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
            {fmtINR(total)}
          </span>
        </div>
      </section>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setServerPinged(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant px-4 py-3 text-xs font-semibold hover:bg-light-surface-container transition-colors"
        >
          <BellRing className="w-4 h-4" aria-hidden="true" />
          <span>Call Server</span>
        </button>
        <button
          type="button"
          onClick={() => setRoute('menu')}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-4 py-3 text-xs font-semibold shadow-sm hover:bg-light-primary-container transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Items</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setRoute('split-check')}
          className="rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant/60 px-4 py-2.5 text-xs font-semibold hover:bg-light-surface-container transition-colors"
        >
          Pay &amp; Split Check
        </button>
        <button
          type="button"
          onClick={() => setRoute('history')}
          className="rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant/60 px-4 py-2.5 text-xs font-semibold hover:bg-light-surface-container transition-colors"
        >
          Past Orders &amp; Invoices
        </button>
      </div>

      {serverPinged && (
        <div className="rounded-2xl bg-light-secondary-container text-light-on-secondary-container p-3.5 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold">
            Your server {activeOrder.serverName} has been notified for {activeOrder.tableName}.
          </span>
        </div>
      )}
    </div>
  );
}

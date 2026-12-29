import { ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { fmtINR } from '../data/seed';

type HistoryFilter = 'all' | 'Dine-In' | 'Pickup';

export function OrderHistoryView() {
  const { orderHistory, reorderFromHistory, setRoute } = useStore();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [openInvoices, setOpenInvoices] = useState<Record<string, boolean>>({});
  const [reorderedId, setReorderedId] = useState<string | null>(null);

  const visible = orderHistory.filter(
    (ord) => filter === 'all' || ord.serviceMode === filter
  );

  const toggleInvoice = (id: string) => {
    setOpenInvoices((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-3xl font-semibold text-light-on-surface">
            Order History
          </h1>
          <p className="text-sm text-light-on-surface-variant">
            Repeat your favorites or view past GST invoices.
          </p>
        </div>
        <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0">
          Ananya S.
        </span>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Filter order history">
        {([
          { id: 'all', label: `All (${orderHistory.length})` },
          { id: 'Dine-In', label: 'Dine-In' },
          { id: 'Pickup', label: 'Pickup' },
        ] as { id: HistoryFilter; label: string }[]).map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                active
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {reorderedId && (
        <div className="rounded-2xl bg-light-secondary-container text-light-on-secondary-container p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold">
              Items from {reorderedId} added to your active cart.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRoute('menu')}
            className="rounded-full bg-light-primary text-light-on-primary px-3 py-1 text-xs font-semibold shrink-0"
          >
            Open Cart
          </button>
        </div>
      )}

      {/* Order Cards */}
      <section aria-label="Past orders" className="flex flex-col gap-4">
        {visible.map((order) => {
          const gstOpen = Boolean(openInvoices[order.id]);
          return (
            <article
              key={order.id}
              className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
                    {order.id}
                  </span>
                  <span className="text-xs text-light-on-surface-variant">
                    {order.dateLabel} · {order.timeLabel} · {order.serviceMode} · {order.locationLabel}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold shrink-0 ${
                    order.paymentStatus === 'Paid' && order.paymentMethod === 'UPI'
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : order.paymentStatus === 'Paid'
                      ? 'bg-light-surface-container text-light-on-surface'
                      : 'bg-light-surface-variant text-light-on-surface-variant'
                  }`}
                >
                  {order.paymentStatus} · {order.paymentMethod}
                </span>
              </div>

              <div className="flex flex-col gap-1.5 py-2 border-y border-light-outline-variant/30">
                {order.items.map((it, idx) => (
                  <div key={`${order.id}-${idx}`} className="flex items-center justify-between text-sm">
                    <span className="text-light-on-surface">
                      {it.qty}× {it.name}
                    </span>
                    <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                      {fmtINR(it.price * it.qty)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Collapsible GST Invoice */}
              {gstOpen && (
                <div className="rounded-xl bg-light-surface-container-low p-3 flex flex-col gap-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-light-on-surface-variant">
                      GSTIN: {order.gstin}
                    </span>
                    <span className="font-mono text-light-on-surface-variant">{order.invoiceId}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Subtotal</span>
                    <span className="font-mono text-light-on-surface tabular-nums">
                      {fmtINR(order.subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">CGST (2.5%) + SGST (2.5%)</span>
                    <span className="font-mono text-light-on-surface tabular-nums">
                      {fmtINR(order.gst)}
                    </span>
                  </div>
                  {order.tip > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-light-on-surface-variant">Staff Tip</span>
                      <span className="font-mono text-light-on-surface tabular-nums">
                        {fmtINR(order.tip)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-light-on-surface-variant">
                    {order.paymentStatus === 'Paid' ? 'Total Paid' : 'Total Due'}
                  </span>
                  <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
                    {fmtINR(order.total)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleInvoice(order.id)}
                    className="rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant px-3.5 py-1.5 text-xs font-semibold hover:bg-light-surface-container transition-colors"
                  >
                    {gstOpen ? 'Hide Invoice' : 'GST Invoice'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      reorderFromHistory(order);
                      setReorderedId(order.id);
                    }}
                    className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 text-xs font-semibold shadow-sm hover:bg-light-primary-container transition-colors"
                  >
                    Reorder
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

import { ArrowLeft, CheckCircle2, CreditCard, QrCode, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { fmtINR } from '../data/seed';

type SplitMode = 'full' | 'even' | 'item';

export function SplitCheckView() {
  const { activeOrder, billing, markActiveOrderPaid, setRoute, showToast } = useStore();

  const [mode, setMode] = useState<SplitMode>('even');
  const [ways, setWays] = useState(2);
  const [selectedItems, setSelectedItems] = useState<Record<number, boolean>>({ 0: true });
  const [payMethod, setPayMethod] = useState<'UPI' | 'Card •••• 4242'>('UPI');
  const [paidSuccess, setPaidSuccess] = useState(false);

  const subtotal = useMemo(
    () => activeOrder.items.reduce((sum, i) => sum + i.price * i.qty, 0),
    [activeOrder.items]
  );
  const gst = Math.round(subtotal * billing.gstRate);
  const tip = Math.round(subtotal * activeOrder.tipRate);
  const fullTotal = subtotal + gst + tip;

  const dueNow = useMemo(() => {
    if (mode === 'full') return fullTotal;
    if (mode === 'even') return Math.round(fullTotal / ways);
    const pickedSubtotal = activeOrder.items.reduce(
      (sum, item, idx) => (selectedItems[idx] ? sum + item.price * item.qty : sum),
      0
    );
    const pickedGst = Math.round(pickedSubtotal * billing.gstRate);
    const pickedTip = Math.round(pickedSubtotal * activeOrder.tipRate);
    return pickedSubtotal + pickedGst + pickedTip;
  }, [mode, ways, fullTotal, activeOrder.items, selectedItems, billing.gstRate, activeOrder.tipRate]);

  const toggleItem = (idx: number) => {
    setSelectedItems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handlePay = () => {
    if (dueNow <= 0) return;
    markActiveOrderPaid(payMethod === 'UPI' ? 'UPI' : 'Card');
    setPaidSuccess(true);
    showToast(`Payment of ${fmtINR(dueNow)} confirmed via ${payMethod}.`);
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Top Flow Back Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant/30">
        <button
          type="button"
          onClick={() => setRoute('status')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-light-on-surface hover:text-light-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
          Ticket {activeOrder.ticketId} · {activeOrder.tableName}
        </span>
      </div>

      <div className="flex flex-col gap-0.5">
        <h1 className="font-headline text-3xl font-semibold text-light-on-surface">
          Pay &amp; Split Check
        </h1>
        <p className="text-sm text-light-on-surface-variant">
          Saffron &amp; Tandoor · {activeOrder.zone}
        </p>
      </div>

      {/* Split Mode Segmented Control */}
      <section aria-label="Split options" className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/40">
          {[
            { id: 'full' as const, label: 'Pay Full' },
            { id: 'even' as const, label: 'Split Evenly' },
            { id: 'item' as const, label: 'By Item' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={`rounded-full py-2 text-xs font-semibold transition-colors ${
                mode === opt.id
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Even Split Way Selector */}
        {mode === 'even' && (
          <div className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-base font-semibold text-light-on-surface">Your Share</span>
              <span className="text-sm text-light-on-surface-variant tabular-nums">
                1 of {ways} guests
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {[2, 3, 4].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setWays(num)}
                  className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                    ways === num
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                  }`}
                >
                  {num}×
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'item' && (
          <div className="rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex flex-col gap-2">
            <span className="text-xs font-semibold text-light-on-surface-variant">
              Tap the dishes you are paying for (includes proportional GST &amp; tip)
            </span>
            {activeOrder.items.map((item, idx) => {
              const checked = Boolean(selectedItems[idx]);
              return (
                <button
                  key={`${item.dishId}-${idx}`}
                  type="button"
                  onClick={() => toggleItem(idx)}
                  className={`w-full rounded-xl p-3 flex items-center justify-between gap-2 text-left transition-colors ${
                    checked
                      ? 'bg-light-surface-variant/45 border border-light-primary'
                      : 'bg-light-surface-container-low border border-transparent hover:bg-light-surface-container'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        checked ? 'text-light-primary' : 'text-light-outline'
                      }`}
                    />
                    <span className="text-sm font-semibold text-light-on-surface">
                      {item.qty}× {item.name}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-light-on-surface tabular-nums">
                    {fmtINR(item.price * item.qty)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Check Breakdown */}
      <section
        aria-label="Check breakdown"
        className="rounded-[20px] bg-light-surface-container-lowest p-5 shadow-sm border border-light-outline-variant/40 flex flex-col gap-2"
      >
        <h2 className="text-base font-semibold text-light-on-surface pb-2 border-b border-light-outline-variant/30">
          {activeOrder.tableName} Check
        </h2>
        {activeOrder.items.map((item, idx) => (
          <div key={`${item.dishId}-row-${idx}`} className="flex items-center justify-between text-sm">
            <span className="text-light-on-surface">
              {item.qty}× {item.name}
            </span>
            <span className="font-mono text-light-on-surface tabular-nums">
              {fmtINR(item.price * item.qty)}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/30 text-sm">
          <span className="text-light-on-surface-variant">
            GST ({Math.round(billing.gstRate * 100)}%)
          </span>
          <span className="font-mono text-light-on-surface-variant tabular-nums">{fmtINR(gst)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-light-on-surface-variant">
            Tip ({Math.round(activeOrder.tipRate * 100)}%)
          </span>
          <span className="font-mono text-light-on-surface-variant tabular-nums">{fmtINR(tip)}</span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/30 text-sm">
          <span className="text-light-on-surface-variant">Full Table Total</span>
          <span className="font-mono font-medium text-light-on-surface tabular-nums">
            {fmtINR(fullTotal)}
          </span>
        </div>
        <div className="flex items-baseline justify-between pt-2 border-t border-light-outline-variant/40">
          <span className="text-base font-semibold text-light-on-surface">Due Now</span>
          <span className="font-mono text-xl font-semibold text-light-primary tabular-nums">
            {fmtINR(dueNow)}
          </span>
        </div>
      </section>

      {/* Payment Method */}
      <section aria-label="Payment method" className="flex flex-col gap-2.5">
        <h2 className="text-base font-semibold text-light-on-surface">Payment Method</h2>

        <button
          type="button"
          onClick={() => setPayMethod('UPI')}
          className={`w-full text-left rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm flex items-center justify-between gap-3 transition-colors ${
            payMethod === 'UPI'
              ? 'border-2 border-light-primary'
              : 'border border-light-outline-variant/40 hover:bg-light-surface-container-low'
          }`}
        >
          <div className="flex items-center gap-3">
            <QrCode className="w-5 h-5 text-light-on-surface shrink-0" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-light-on-surface">UPI (GPay / PhonePe)</span>
              <span className="text-xs text-light-on-surface-variant">Instant zero-fee checkout</span>
            </div>
          </div>
          {payMethod === 'UPI' && (
            <CheckCircle2 className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setPayMethod('Card •••• 4242')}
          className={`w-full text-left rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm flex items-center justify-between gap-3 transition-colors ${
            payMethod === 'Card •••• 4242'
              ? 'border-2 border-light-primary'
              : 'border border-light-outline-variant/40 hover:bg-light-surface-container-low'
          }`}
        >
          <div className="flex items-center gap-3">
            <CreditCard className="w-5 h-5 text-light-on-surface-variant shrink-0" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-light-on-surface">
                RuPay / Visa •••• 4242
              </span>
              <span className="text-xs text-light-on-surface-variant">Saved card</span>
            </div>
          </div>
          {payMethod === 'Card •••• 4242' && (
            <CheckCircle2 className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
          )}
        </button>
      </section>

      {/* Pay Button */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={dueNow <= 0}
          onClick={handlePay}
          className="w-full inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary px-6 py-3.5 text-sm font-semibold shadow-sm hover:bg-light-primary-container transition-colors disabled:opacity-50 tabular-nums"
        >
          Pay {fmtINR(dueNow)} · {payMethod}
        </button>

        {paidSuccess && (
          <div className="rounded-[20px] bg-light-secondary-container text-light-on-secondary-container p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold">
                Payment confirmed! Receipt saved to Order History.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRoute('history')}
              className="rounded-full bg-light-primary text-light-on-primary px-3 py-1 text-xs font-semibold shrink-0"
            >
              View Receipt
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

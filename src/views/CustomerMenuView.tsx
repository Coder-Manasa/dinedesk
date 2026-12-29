import { CheckCircle2, Leaf, Minus, Plus, Search, ShoppingBag, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DishImage } from '../components/DishImage';
import { useStore } from '../context/StoreContext';
import { fmtINR } from '../data/seed';
import type { DietaryFilter, Dish, MenuCategory, ServiceMode } from '../types';

const SECTIONS: { id: string; category: MenuCategory; title: string; subtitle: string; mobileLabel: string }[] = [
  {
    id: 'tandoor-starters',
    category: 'Tandoor Starters',
    title: 'Tandoor & Kebabs',
    subtitle: 'Charcoal-fired starters',
    mobileLabel: 'Tandoor',
  },
  {
    id: 'curries-biryani',
    category: 'Curries & Biryani',
    title: 'Curries & Dum Biryani',
    subtitle: 'Slow-simmered classics & handi rice',
    mobileLabel: 'Curries',
  },
  {
    id: 'mithai',
    category: 'Mithai',
    title: 'Mithai & Desserts',
    subtitle: 'Warm house-made sweets',
    mobileLabel: 'Mithai',
  },
];

const DIETARY_CHIPS: { id: DietaryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'vegetarian', label: 'Pure Veg' },
  { id: 'gluten-free', label: 'Gluten-Free' },
  { id: 'chefs-pick', label: "Chef's Pick" },
];

const SERVICE_MODES: ServiceMode[] = ['Dine-In', 'Pickup', 'Delivery'];
const TIP_OPTIONS = [
  { label: '5%', value: 0.05 },
  { label: '10%', value: 0.1 },
  { label: '15%', value: 0.15 },
  { label: 'None', value: 0 },
];

export function CustomerMenuView() {
  const {
    dishes,
    cart,
    tipRate,
    setTipRate,
    serviceMode,
    setServiceMode,
    kitchenNote,
    setKitchenNote,
    addToCart,
    updateCartQty,
    placeOrder,
    billing,
    cartCount,
    cartSubtotal,
    activeOrder,
    setRoute,
  } = useStore();

  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState<DietaryFilter>('all');
  const [mobileCategory, setMobileCategory] = useState<'all' | MenuCategory>('all');
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dishes.filter((d) => {
      const matchesDiet = dietFilter === 'all' || d.dietTags.includes(dietFilter);
      const matchesSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q);
      return matchesDiet && matchesSearch;
    });
  }, [dishes, search, dietFilter]);

  const mobileFiltered = useMemo(() => {
    return filteredDishes.filter((d) => mobileCategory === 'all' || d.category === mobileCategory);
  }, [filteredDishes, mobileCategory]);

  const gstAmount = Math.round(cartSubtotal * billing.gstRate);
  const tipAmount = Math.round(cartSubtotal * tipRate);
  const grandTotal = cartSubtotal + gstAmount + tipAmount;

  const cartEntries = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const dish = dishes.find((d) => d.id === id);
        return dish ? { dish, qty } : null;
      })
      .filter((x): x is { dish: Dish; qty: number } => Boolean(x));
  }, [cart, dishes]);

  const handlePlaceOrder = () => {
    const record = placeOrder();
    if (!record) return;
    setConfirmation(`Order ${record.id} sent to kitchen! Est. prep 18 min.`);
    setDrawerOpen(false);
  };

  const renderOrderTray = () => (
    <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-md border border-light-outline-variant/40 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-2xl font-semibold text-light-on-surface">Your Order</h2>
          <span className="font-mono text-xs font-medium text-light-on-surface-variant tabular-nums">
            Ticket {activeOrder.ticketId} · {activeOrder.tableName}
          </span>
        </div>
        <span className="rounded-full bg-light-surface-container px-3 py-1 text-xs font-semibold text-light-on-surface tabular-nums whitespace-nowrap">
          {cartCount} {cartCount === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Service Mode */}
      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/30"
        role="group"
        aria-label="Service mode"
      >
        {SERVICE_MODES.map((mode) => {
          const active = serviceMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setServiceMode(mode)}
              className={`rounded-full py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {mode}
            </button>
          );
        })}
      </div>

      {/* Cart Items */}
      <div className="flex flex-col divide-y divide-light-outline-variant/30">
        {cartEntries.length === 0 ? (
          <p className="py-4 text-sm text-light-on-surface-variant text-center">
            Your order tray is empty. Tap &ldquo;Add to order&rdquo; on any dish to begin.
          </p>
        ) : (
          cartEntries.map(({ dish, qty }) => (
            <div key={dish.id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-light-on-surface truncate">{dish.name}</p>
                <p className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                  {fmtINR(dish.price * qty)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label={`Remove one ${dish.name}`}
                  onClick={() => updateCartQty(dish.id, -1)}
                  className="w-7 h-7 rounded-full bg-light-surface-container text-light-on-surface flex items-center justify-center hover:bg-light-surface-container-high transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-5 text-center font-mono text-xs font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label={`Add one ${dish.name}`}
                  onClick={() => updateCartQty(dish.id, 1)}
                  className="w-7 h-7 rounded-full bg-light-surface-container text-light-on-surface flex items-center justify-center hover:bg-light-surface-container-high transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Kitchen Note */}
      <div className="flex flex-col gap-1">
        <label htmlFor="kitchen-note" className="text-xs font-semibold text-light-on-surface-variant">
          Kitchen note
        </label>
        <input
          id="kitchen-note"
          type="text"
          value={kitchenNote}
          onChange={(e) => setKitchenNote(e.target.value)}
          placeholder="Spice level, Jain prep, or extra naan..."
          className="w-full rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 px-3 py-2 text-sm text-light-on-surface placeholder:text-light-on-surface-variant/80 focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary"
        />
      </div>

      {/* Tip Bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-light-on-surface-variant">Staff tip</span>
          <span className="font-mono text-xs font-medium text-light-on-surface tabular-nums">
            {tipRate === 0 ? 'None' : `${Math.round(tipRate * 100)}%`} ({fmtINR(tipAmount)})
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {TIP_OPTIONS.map((opt) => {
            const active = tipRate === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => setTipRate(opt.value)}
                className={`rounded-full py-1.5 font-mono text-xs font-medium transition-colors tabular-nums ${
                  active
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-low border border-light-outline-variant/60 text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Totals */}
      <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant/40">
        <div className="flex items-center justify-between text-sm">
          <span className="text-light-on-surface-variant">Subtotal</span>
          <span className="font-mono font-medium text-light-on-surface tabular-nums">
            {fmtINR(cartSubtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-light-on-surface-variant">
            GST ({Math.round(billing.gstRate * 100)}%)
          </span>
          <span className="font-mono font-medium text-light-on-surface tabular-nums">
            {fmtINR(gstAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-light-on-surface-variant">Tip</span>
          <span className="font-mono font-medium text-light-on-surface tabular-nums">
            {fmtINR(tipAmount)}
          </span>
        </div>
        <div className="flex items-baseline justify-between pt-2 mt-1 border-t border-light-outline-variant/40">
          <span className="text-base font-semibold text-light-on-surface">Total</span>
          <span className="font-mono text-xl font-semibold text-light-on-surface tabular-nums">
            {fmtINR(grandTotal)}
          </span>
        </div>
      </div>

      {/* Place Order Button */}
      <button
        type="button"
        disabled={cartEntries.length === 0}
        onClick={handlePlaceOrder}
        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-3.5 text-sm font-semibold shadow-sm transition-colors hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:scale-[0.99]"
      >
        <span className="tabular-nums">Place Order · {fmtINR(grandTotal)}</span>
      </button>

      {/* Secondary Quick Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setRoute('split-check')}
          className="rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant/60 py-2 text-xs font-semibold hover:bg-light-surface-container transition-colors"
        >
          Split Check
        </button>
        <button
          type="button"
          onClick={() => setRoute('history')}
          className="rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant/60 py-2 text-xs font-semibold hover:bg-light-surface-container transition-colors"
        >
          Past Receipts
        </button>
      </div>

      {confirmation && (
        <div className="rounded-xl bg-light-secondary-container text-light-on-secondary-container p-3 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold">{confirmation}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRoute('status')}
              className="rounded-full bg-light-primary text-light-on-primary px-3 py-1 text-xs font-semibold"
            >
              Track Live Status
            </button>
            <button
              type="button"
              onClick={() => setRoute('kitchen')}
              className="rounded-full bg-light-surface-container-lowest text-light-on-surface px-3 py-1 text-xs font-semibold"
            >
              View on KDS
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 lg:py-6 pb-28 lg:pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Menu Catalog */}
        <section aria-label="Digital Menu" className="lg:col-span-8 flex flex-col gap-6">
          {/* Header & Controls */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="font-headline text-3xl lg:text-[32px] lg:leading-[38px] font-semibold text-light-on-surface text-balance">
                <span className="hidden lg:inline">Evening Tandoor &amp; Curry Menu</span>
                <span className="lg:hidden">Evening Menu</span>
              </h1>
              <span className="text-xs font-semibold text-light-on-surface-variant tabular-nums">
                <span className="hidden lg:inline">Open until 11:00 PM · Est. prep 15–20 min</span>
                <span className="lg:hidden">{serviceMode} · Est. prep 15–20 min</span>
              </span>
            </div>

            {/* Search & Dietary Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex items-center w-full sm:max-w-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-4 py-2 shadow-sm focus-within:ring-2 focus-within:ring-light-primary focus-within:border-light-primary">
                <Search className="w-4 h-4 text-light-on-surface-variant mr-2 shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search menu"
                  placeholder="Search tikka, biryani, curries..."
                  className="w-full bg-transparent border-0 p-0 text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0"
                />
              </div>

              {/* Desktop Dietary Chips */}
              <div className="hidden sm:flex flex-wrap items-center gap-2" role="group" aria-label="Dietary filters">
                {DIETARY_CHIPS.map((chip) => {
                  const active = dietFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDietFilter(chip.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-light-primary text-light-on-primary shadow-sm'
                          : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      {chip.id === 'vegetarian' && (
                        <Leaf
                          className={`w-3.5 h-3.5 ${active ? 'text-light-on-primary' : 'text-light-secondary'}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Mobile Category Chips (matches Mobile_Menu___Ordering.html) */}
              <div className="flex sm:hidden flex-wrap items-center gap-1.5" role="group" aria-label="Categories">
                <button
                  type="button"
                  onClick={() => setMobileCategory('all')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    mobileCategory === 'all'
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant'
                  }`}
                >
                  All
                </button>
                {SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setMobileCategory(s.category)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      mobileCategory === s.category
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant'
                    }`}
                  >
                    {s.mobileLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Desktop Category Quick Jump Pills */}
            <div className="hidden sm:flex flex-wrap items-center gap-2 pt-1 border-b border-light-outline-variant/30 pb-4">
              {SECTIONS.map((sec) => {
                const count = filteredDishes.filter((d) => d.category === sec.category).length;
                return (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="rounded-full bg-light-surface-container text-light-on-surface px-4 py-1.5 text-xs font-semibold hover:bg-light-surface-container-high transition-colors tabular-nums"
                  >
                    {sec.title} ({count})
                  </a>
                );
              })}
            </div>
          </div>

          {/* Desktop Categorized Dish List */}
          <div className="hidden sm:flex flex-col gap-8">
            {SECTIONS.map((sec) => {
              const items = filteredDishes.filter((d) => d.category === sec.category);
              if (items.length === 0) return null;
              return (
                <section key={sec.id} id={sec.id} className="flex flex-col gap-4 scroll-mt-24">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-headline text-2xl font-semibold text-light-on-surface">
                      {sec.title}
                    </h2>
                    <span className="text-xs font-semibold text-light-on-surface-variant">
                      {sec.subtitle}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3.5">
                    {items.map((dish) => {
                      const inCartQty = cart[dish.id] ?? 0;
                      return (
                        <article
                          key={dish.id}
                          className={`rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm border border-light-outline-variant/40 flex items-center gap-4 transition-opacity ${
                            dish.available ? '' : 'opacity-65'
                          }`}
                        >
                          <DishImage src={dish.image} alt={dish.name} className="w-24 h-24 rounded-xl" />
                          <div className="flex-1 min-w-0 flex flex-col gap-1">
                            <div className="flex items-baseline justify-between gap-3">
                              <h3 className="text-base font-semibold text-light-on-surface">
                                {dish.name}
                              </h3>
                              <span className="font-mono text-sm font-medium text-light-on-surface tabular-nums shrink-0">
                                {fmtINR(dish.price)}
                              </span>
                            </div>
                            <p className="text-sm text-light-on-surface-variant max-w-prose">
                              {dish.description}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                              <div className="flex items-center gap-2 text-xs text-light-on-surface-variant">
                                <span
                                  className={`font-semibold inline-flex items-center gap-1 ${
                                    dish.dietLabel === 'Pure Veg'
                                      ? 'text-light-secondary'
                                      : 'text-light-on-surface-variant'
                                  }`}
                                >
                                  {dish.dietLabel === 'Pure Veg' && (
                                    <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  {dish.dietLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{dish.prepMinutes} min</span>
                                {!dish.available && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-light-error">Sold out (86&apos;d)</span>
                                  </>
                                )}
                              </div>

                              {dish.available ? (
                                inCartQty > 0 ? (
                                  <div className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container p-0.5">
                                    <button
                                      type="button"
                                      aria-label={`Decrease ${dish.name}`}
                                      onClick={() => updateCartQty(dish.id, -1)}
                                      className="w-7 h-7 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center shadow-sm hover:bg-light-surface-container-high"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="min-w-[1.5rem] text-center font-mono text-xs font-semibold tabular-nums">
                                      {inCartQty}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Increase ${dish.name}`}
                                      onClick={() => addToCart(dish.id)}
                                      className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm hover:bg-light-primary-container"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(dish.id)}
                                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 text-xs font-semibold shadow-sm hover:bg-light-primary-container transition-colors"
                                  >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Add to order</span>
                                  </button>
                                )
                              ) : (
                                <span className="rounded-full bg-light-error-container text-light-on-error-container px-3 py-1 text-xs font-semibold">
                                  Unavailable
                                </span>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {filteredDishes.length === 0 && (
              <div className="rounded-[20px] bg-light-surface-container-lowest p-10 text-center border border-light-outline-variant/40">
                <p className="text-sm text-light-on-surface-variant mb-3">
                  No dishes match your search or dietary filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setDietFilter('all');
                  }}
                  className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 text-xs font-semibold"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>

          {/* Mobile Compact Dish List */}
          <div className="flex sm:hidden flex-col gap-3">
            {mobileFiltered.map((dish) => {
              const qty = cart[dish.id] ?? 0;
              return (
                <article
                  key={dish.id}
                  className={`rounded-2xl bg-light-surface-container-lowest p-2.5 shadow-sm border border-light-outline-variant/40 flex items-center gap-3 ${
                    dish.available ? '' : 'opacity-65'
                  }`}
                >
                  <DishImage src={dish.image} alt={dish.name} className="w-20 h-20 rounded-xl" />
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-light-on-surface truncate">
                        {dish.shortName}
                      </h2>
                      <span className="font-mono text-xs font-semibold text-light-on-surface tabular-nums shrink-0">
                        {fmtINR(dish.price)}
                      </span>
                    </div>
                    <p className="text-xs text-light-on-surface-variant truncate">
                      {dish.shortDescription}
                    </p>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[11px] font-semibold text-light-on-surface-variant">
                        {dish.available ? dish.dietLabel : "Sold out (86'd)"}
                      </span>
                      {dish.available && (
                        <button
                          type="button"
                          onClick={() => addToCart(dish.id)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-light-primary text-light-on-primary px-3 py-1 text-xs font-semibold shadow-sm"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          <span>{qty > 0 ? `Add (${qty})` : 'Add'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Right Column: Desktop Sticky Order Tray */}
        <aside aria-label="Order Tray" className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24">
          {renderOrderTray()}
        </aside>
      </div>

      {/* Mobile Floating Order Summary Bar (matches Mobile_Menu___Ordering.html) */}
      <div className="lg:hidden fixed bottom-[62px] inset-x-0 z-20 px-4 pb-2">
        <div className="rounded-full bg-light-primary text-light-on-primary px-4 py-2.5 shadow-lg flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold tabular-nums">
              {cartCount} {cartCount === 1 ? 'item' : 'items'} · {fmtINR(cartSubtotal)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-full bg-light-surface-container-lowest text-light-on-surface px-4 py-1.5 text-xs font-semibold shadow-sm"
          >
            View Order
          </button>
        </div>
      </div>

      {/* Mobile Order Drawer Modal */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/45">
          <div className="max-h-[88vh] overflow-y-auto rounded-t-[24px] bg-light-surface p-4">
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="text-sm font-semibold text-light-on-surface">Review &amp; Place Order</span>
              <button
                type="button"
                aria-label="Close order tray"
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderOrderTray()}
          </div>
        </div>
      )}
    </div>
  );
}

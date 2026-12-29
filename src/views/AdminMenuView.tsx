import { Check, CheckCircle2, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DishImage } from '../components/DishImage';
import { useStore } from '../context/StoreContext';
import { fmtINR } from '../data/seed';
import type { MenuCategory, SpiceLevel } from '../types';

type CatFilter = 'all' | MenuCategory;

const CATEGORIES: { id: CatFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Tandoor Starters', label: 'Tandoor Starters' },
  { id: 'Curries & Biryani', label: 'Curries & Biryani' },
  { id: 'Mithai', label: 'Mithai' },
];

const SPICE_OPTIONS: SpiceLevel[] = ['Mild', 'Medium', 'Hot'];

export function AdminMenuView() {
  const { dishes, updateDish, toggleDishStock, billing, updateBillingDefaults } = useStore();
  const [catFilter, setCatFilter] = useState<CatFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(dishes[0]?.id ?? 'paneer_tikka');

  const selectedDish = dishes.find((d) => d.id === selectedId) ?? dishes[0];

  const [priceInput, setPriceInput] = useState<number>(selectedDish.price);
  const [spiceInput, setSpiceInput] = useState<SpiceLevel>(selectedDish.spice);
  const [prepInput, setPrepInput] = useState<number>(selectedDish.prepMinutes);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDish) return;
    setPriceInput(selectedDish.price);
    setSpiceInput(selectedDish.spice);
    setPrepInput(selectedDish.prepMinutes);
    setSavedToast(null);
  }, [selectedDish?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dishes.filter((d) => {
      const matchesCat = catFilter === 'all' || d.category === catFilter;
      const matchesQ = !q || d.name.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [dishes, catFilter, search]);

  const activeCount = dishes.filter((d) => d.available).length;
  const soldOutCount = dishes.length - activeCount;
  const pureVegCount = dishes.filter((d) => d.dietLabel === 'Pure Veg').length;
  const avgPrice = Math.round(dishes.reduce((sum, d) => sum + d.price, 0) / dishes.length);

  const handleSave = () => {
    const safePrice = Math.max(50, Number(priceInput) || 100);
    const safePrep = Math.max(3, Number(prepInput) || 10);
    updateDish(selectedDish.id, { price: safePrice, spice: spiceInput, prepMinutes: safePrep });
    setSavedToast(`Saved ${selectedDish.name} at ${fmtINR(safePrice)} · ${spiceInput} Spice.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Page Header & Top KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-3xl font-semibold text-light-on-surface">
            Menu &amp; Pricing Admin
          </h1>
          <span className="text-sm text-light-on-surface-variant">
            Saffron &amp; Tandoor · Live Digital Menu · {billing.currency}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Active Dishes</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              {activeCount} / {dishes.length}
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Avg Price</span>
            <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
              {fmtINR(avgPrice)}
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">Pure Veg</span>
            <span className="font-mono text-base font-semibold text-light-secondary tabular-nums">
              {pureVegCount} dishes
            </span>
          </div>
          <div className="rounded-[18px] bg-light-surface-container-lowest px-4 py-2.5 shadow-sm border border-light-outline-variant/40 flex flex-col">
            <span className="text-xs font-semibold text-light-on-surface-variant">86&apos;d / Out</span>
            <span className="font-mono text-base font-semibold text-light-primary tabular-nums">
              {soldOutCount} {soldOutCount === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Filters, Search & Catalog */}
        <section aria-label="Menu items catalog" className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by category">
              {CATEGORIES.map((c) => {
                const active = catFilter === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCatFilter(c.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {c.id === 'all' ? `${c.label} (${dishes.length})` : c.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-60">
              <Search
                className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes..."
                aria-label="Search dishes"
                className="w-full rounded-full bg-light-surface-container-lowest border border-light-outline-variant/60 pl-10 pr-4 py-1.5 text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-2 focus:ring-light-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {filtered.map((dish) => {
              const selected = dish.id === selectedDish.id;
              return (
                <article
                  key={dish.id}
                  onClick={() => setSelectedId(dish.id)}
                  className={`rounded-[20px] bg-light-surface-container-lowest p-4 shadow-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 cursor-pointer transition-all ${
                    selected
                      ? 'border-2 border-light-primary'
                      : 'border border-light-outline-variant/40 hover:bg-light-surface-container-low'
                  } ${dish.available ? '' : 'opacity-65'}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <DishImage src={dish.image} alt={dish.name} className="w-16 h-16 rounded-xl" />
                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-semibold text-light-on-surface">{dish.name}</h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            dish.dietLabel === 'Pure Veg'
                              ? 'bg-light-secondary-container text-light-on-secondary-container'
                              : dish.dietLabel === 'Dairy-Free'
                              ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                              : 'bg-light-surface-container text-light-on-surface'
                          }`}
                        >
                          {dish.dietLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap text-xs text-light-on-surface-variant">
                        <span>{dish.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            dish.spice === 'Hot'
                              ? 'text-light-error'
                              : dish.spice === 'Medium'
                              ? 'text-light-primary'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {dish.spice === 'Sweet' ? 'Sweet' : `${dish.spice} Spice`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{dish.prepMinutes} min</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-base font-semibold text-light-on-surface tabular-nums">
                      {fmtINR(dish.price)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleDishStock(dish.id);
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        dish.available
                          ? 'bg-light-secondary-container text-light-on-secondary-container hover:opacity-85'
                          : 'bg-light-error-container text-light-on-error-container hover:opacity-85'
                      }`}
                    >
                      {dish.available ? 'In Stock' : "86'd"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Right: Dish Editor & Tax Defaults */}
        <aside aria-label="Dish pricing editor" className="lg:col-span-4 flex flex-col gap-4">
          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-md border border-light-outline-variant/40 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-2xl font-semibold text-light-on-surface">
                  {selectedDish.name}
                </h2>
                <span className="text-xs font-semibold text-light-on-surface-variant">
                  {selectedDish.category} · {selectedDish.dietLabel}
                </span>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold shrink-0 ${
                  selectedDish.available
                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                    : 'bg-light-error-container text-light-on-error-container'
                }`}
              >
                {selectedDish.available ? 'In Stock' : "86'd"}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="editor-price-input"
                className="text-xs font-semibold text-light-on-surface-variant"
              >
                Menu Price (INR ₹)
              </label>
              <div className="relative">
                <span className="font-mono text-sm text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2">
                  ₹
                </span>
                <input
                  id="editor-price-input"
                  type="number"
                  value={priceInput}
                  min={50}
                  step={10}
                  onChange={(e) => setPriceInput(Number(e.target.value))}
                  className="w-full rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 pl-8 pr-3 py-2 font-mono text-sm text-light-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="editor-prep-input"
                className="text-xs font-semibold text-light-on-surface-variant"
              >
                Est. Prep Time (minutes)
              </label>
              <input
                id="editor-prep-input"
                type="number"
                value={prepInput}
                min={3}
                max={60}
                onChange={(e) => setPrepInput(Number(e.target.value))}
                className="w-full rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 px-3 py-2 font-mono text-sm text-light-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-light-on-surface-variant">Spice Level</span>
              <div className="grid grid-cols-3 gap-1.5">
                {SPICE_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpiceInput(sp)}
                    className={`rounded-full py-1.5 text-xs font-semibold transition-colors ${
                      spiceInput === sp
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-3 text-sm font-semibold shadow-sm hover:bg-light-primary-container transition-colors"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Save Changes</span>
            </button>

            {savedToast && (
              <div className="rounded-xl bg-light-secondary-container text-light-on-secondary-container px-3.5 py-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold">{savedToast}</span>
              </div>
            )}
          </div>

          {/* Tax & Billing Defaults */}
          <div className="rounded-[20px] bg-light-surface-container-lowest p-6 shadow-sm border border-light-outline-variant/40 flex flex-col gap-2.5">
            <h2 className="text-lg font-semibold text-light-on-surface">Tax &amp; Billing Defaults</h2>
            <div className="flex items-center justify-between py-1.5 border-b border-light-outline-variant/30 text-sm">
              <span className="text-light-on-surface-variant">Currency</span>
              <span className="font-mono font-medium text-light-on-surface">{billing.currency}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-light-outline-variant/30 text-sm">
              <span className="text-light-on-surface-variant">Restaurant GST</span>
              <select
                aria-label="Restaurant GST rate"
                value={billing.gstRate}
                onChange={(e) => updateBillingDefaults({ gstRate: Number(e.target.value) })}
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 px-2 py-1 font-mono text-xs font-semibold text-light-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                <option value={0.05}>5.0%</option>
                <option value={0.12}>12.0%</option>
                <option value={0.18}>18.0%</option>
              </select>
            </div>
            <div className="flex items-center justify-between py-1.5 text-sm">
              <span className="text-light-on-surface-variant">Default Tip</span>
              <span className="font-mono font-medium text-light-on-surface tabular-nums">
                {Math.round(billing.defaultTipRate * 100)}%
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

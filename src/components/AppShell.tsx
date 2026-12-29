import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChefHat,
  CloudUpload,
  CreditCard,
  LayoutGrid,
  LogIn,
  LogOut,
  ReceiptText,
  SlidersHorizontal,
  Table2,
  Users,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import React from 'react';
import { useStore } from '../context/StoreContext';
import type { RouteId } from '../types';

const PRIMARY_NAV: { id: RouteId; label: string; matches: RouteId[] }[] = [
  { id: 'menu', label: 'Menu', matches: ['menu'] },
  { id: 'reservations', label: 'Reservations', matches: ['reservations'] },
  { id: 'status', label: 'Order Status', matches: ['status', 'split-check', 'history'] },
  { id: 'kitchen', label: 'Kitchen', matches: ['kitchen'] },
  { id: 'floor', label: 'Floor Plan', matches: ['floor', 'admin-menu', 'staff', 'analytics'] },
];

const OPS_TABS: { id: RouteId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'floor', label: 'Floor Plan', icon: LayoutGrid },
  { id: 'admin-menu', label: 'Menu & Pricing', icon: SlidersHorizontal },
  { id: 'staff', label: 'Staff & Shifts', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

const ORDER_TABS: { id: RouteId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'status', label: 'Live Status', icon: CheckCircle2 },
  { id: 'split-check', label: 'Split Check', icon: CreditCard },
  { id: 'history', label: 'Order History', icon: ReceiptText },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    activeOrder,
    cartCount,
    toastMessage,
    user,
    isAdmin,
    hasSeededDemo,
    seedingDemo,
    signInWithGoogle,
    signOutUser,
    seedDemoData,
  } = useStore();

  const isOpsRoute = route === 'floor' || route === 'admin-menu' || route === 'staff' || route === 'analytics';
  const isOrderRoute = route === 'status' || route === 'split-check' || route === 'history';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Shared DineDesk Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-sm border-b border-light-outline-variant/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Brand & Venue */}
          <button
            type="button"
            onClick={() => setRoute('menu')}
            className="flex items-center gap-2.5 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-full pr-2"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm shrink-0">
              <Utensils className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="font-headline text-base font-semibold text-light-on-surface whitespace-nowrap">
                DineDesk
              </span>
              <span className="text-[11px] font-semibold text-light-on-surface-variant whitespace-nowrap">
                Saffron &amp; Tandoor
              </span>
            </div>
          </button>

          {/* Primary Segmented Navigation (Desktop) */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1 bg-light-surface-container-low p-1 rounded-full border border-light-outline-variant/30"
          >
            {PRIMARY_NAV.map((item) => {
              const active = item.matches.includes(route);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoute(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                    active
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Context & Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setRoute('floor')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {activeOrder.tableName} · {activeOrder.zone}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRoute('reservations')}
              className="hidden md:inline-flex items-center justify-center rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              Reserve Table
            </button>
            <button
              type="button"
              onClick={() => setRoute('kitchen')}
              aria-label="Open Kitchen Display"
              className="lg:hidden inline-flex items-center gap-1 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant/60 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ChefHat className="w-3.5 h-3.5" aria-hidden="true" />
              <span>KDS</span>
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                title={`Signed in as ${user.email ?? user.displayName ?? 'Guest'}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant/60 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-light-surface-container transition-colors"
              >
                <span className="w-5 h-5 rounded-full bg-light-primary text-light-on-primary text-[10px] font-semibold flex items-center justify-center uppercase">
                  {(user.displayName || user.email || 'U').slice(0, 1)}
                </span>
                <span className="hidden xl:inline max-w-[100px] truncate">
                  {user.displayName?.split(' ')[0] || 'Account'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>

        {/* Tablet/Mobile secondary jump strip for Ops & Kitchen */}
        <div className="lg:hidden border-t border-light-outline-variant/25 bg-light-surface-container-low/70 overflow-x-auto">
          <div className="flex items-center gap-1 px-4 py-1.5 min-w-max">
            {PRIMARY_NAV.map((item) => {
              const active = item.matches.includes(route);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoute(item.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Contextual Sub-Navigation for Operations Suite */}
      {isOpsRoute && (
        <div className="bg-light-surface-container-low border-b border-light-outline-variant/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto">
            {OPS_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = route === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoute(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant/60 shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            {isAdmin && !hasSeededDemo && (
              <button
                type="button"
                disabled={seedingDemo}
                onClick={() => void seedDemoData()}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{seedingDemo ? 'Syncing...' : 'Sync Sample Data'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Contextual Sub-Navigation for Order Tracking / Split Check / History */}
      {isOrderRoute && (
        <div className="bg-light-surface-container-low border-b border-light-outline-variant/30">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-center gap-1.5 overflow-x-auto">
            {ORDER_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = route === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoute(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant/60 shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 pb-24 lg:pb-10">{children}</main>

      {/* Global Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-light-inverse-surface text-light-inverse-on-surface px-5 py-2.5 text-xs font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap max-w-[92vw] truncate"
        >
          <CheckCircle2 className="w-4 h-4 text-light-secondary-container shrink-0" aria-hidden="true" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* Mobile Bottom Navigation (matches Stitch mobile screens) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/40 px-4 py-2 grid grid-cols-3 gap-1"
      >
        <button
          type="button"
          onClick={() => setRoute('menu')}
          aria-current={route === 'menu' ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition-colors ${
            route === 'menu' ? 'text-light-primary' : 'text-light-on-surface-variant'
          }`}
        >
          <div className="relative">
            <UtensilsCrossed className="w-5 h-5" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-light-primary text-light-on-primary text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-semibold">Menu</span>
        </button>

        <button
          type="button"
          onClick={() => setRoute('reservations')}
          aria-current={route === 'reservations' ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition-colors ${
            route === 'reservations' ? 'text-light-primary' : 'text-light-on-surface-variant'
          }`}
        >
          <Calendar className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-semibold">Reserve</span>
        </button>

        <button
          type="button"
          onClick={() => setRoute('status')}
          aria-current={isOrderRoute ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition-colors ${
            isOrderRoute ? 'text-light-primary' : 'text-light-on-surface-variant'
          }`}
        >
          <ReceiptText className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-semibold">Track</span>
        </button>
      </nav>
    </div>
  );
}

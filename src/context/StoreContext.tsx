import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
} from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  checkBackendHealth,
  mapPgOrderToActiveOrder,
  mapPgOrderToRecord,
  mapPgOrderToTicket,
  pgCreateOrder,
  pgCreateReservation,
  pgFetchBilling,
  pgFetchDishes,
  pgFetchOrders,
  pgFetchReservations,
  pgFetchStaff,
  pgFetchTables,
  pgToggleOrderItem,
  pgUpdateBilling,
  pgUpdateDish,
  pgUpdateOrder,
  pgUpdateReservation,
  pgUpdateStaff,
  pgUpdateTable,
} from '../api/postgresClient';
import {
  INITIAL_ACTIVE_ORDER,
  INITIAL_BILLING_DEFAULTS,
  INITIAL_DISHES,
  INITIAL_KDS_TICKETS,
  INITIAL_ORDER_HISTORY,
  INITIAL_RESERVATIONS,
  INITIAL_STAFF,
  INITIAL_TABLES,
} from '../data/seed';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  ActiveOrderState,
  BillingDefaults,
  DiningTable,
  Dish,
  KdsTicket,
  OrderRecord,
  Reservation,
  RouteId,
  SeatingZone,
  ServiceMode,
  SpiceLevel,
  StaffMember,
  TableStatus,
} from '../types';

const CART_STORAGE_KEY = 'dinedesk_cart_v1';

interface LocalCartState {
  cart: Record<string, number>;
  tipRate: number;
  serviceMode: ServiceMode;
  kitchenNote: string;
}

function loadLocalCart(): LocalCartState {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalCartState>;
      return {
        cart: parsed.cart ?? { paneer_tikka: 1, butter_chicken: 1 },
        tipRate: parsed.tipRate ?? 0.1,
        serviceMode: parsed.serviceMode ?? 'Dine-In',
        kitchenNote: parsed.kitchenNote ?? '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    cart: { paneer_tikka: 1, butter_chicken: 1 },
    tipRate: 0.1,
    serviceMode: 'Dine-In',
    kitchenNote: '',
  };
}

interface FirestoreOrderDoc {
  ownerId: string;
  ticketId: string;
  invoiceId: string;
  dateLabel: string;
  timeLabel: string;
  serviceMode: ServiceMode;
  locationLabel: string;
  tableName: string;
  zone: SeatingZone;
  zoneOrMeta: string;
  serverName?: string;
  elapsed: string;
  kdsPriority: 'normal' | 'rush' | 'new';
  kdsStatusLabel: string;
  started: boolean;
  bumped: boolean;
  paymentMethod: string;
  paymentStatus: 'Paid' | 'Pending';
  subtotal: number;
  gst: number;
  tip: number;
  tipRate: number;
  total: number;
  gstin: string;
  estReadyMin: number;
  estPlatingTime: string;
  estServedTime: string;
  note: string;
  items: {
    id: string;
    dishId: string;
    name: string;
    qty: number;
    price: number;
    station: Dish['station'];
    ready: boolean;
    note?: string;
  }[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

function stripUndefined<T extends object>(obj: T): T {
  const clean: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      clean[k] = v;
    }
  });
  return clean as T;
}

function mapDocToOrderRecord(id: string, data: FirestoreOrderDoc): OrderRecord {
  return {
    id: data.ticketId || id,
    invoiceId: data.invoiceId,
    dateLabel: data.dateLabel,
    timeLabel: data.timeLabel,
    serviceMode: data.serviceMode,
    locationLabel: data.locationLabel,
    paymentMethod: data.paymentMethod,
    paymentStatus: data.paymentStatus,
    subtotal: data.subtotal,
    gst: data.gst,
    tip: data.tip,
    total: data.total,
    gstin: data.gstin,
    items: (data.items || []).map((it) => ({
      dishId: it.dishId,
      name: it.name,
      qty: it.qty,
      price: it.price,
    })),
  };
}

function mapDocToTicket(data: FirestoreOrderDoc): KdsTicket {
  return {
    id: data.ticketId,
    tableLabel: data.tableName,
    serviceMode: data.serviceMode,
    zoneOrMeta: data.zoneOrMeta,
    serverName: data.serverName,
    elapsed: data.elapsed,
    priority: data.kdsPriority,
    statusLabel: data.kdsStatusLabel,
    started: data.started,
    bumped: data.bumped,
    items: (data.items || []).map((it) => ({
      id: it.id,
      dishId: it.dishId,
      name: it.name,
      qty: it.qty,
      station: it.station,
      ready: it.ready,
      note: it.note,
    })),
  };
}

function mapDocToActiveOrder(data: FirestoreOrderDoc): ActiveOrderState {
  return {
    ticketId: data.ticketId,
    tableName: data.tableName,
    zone: data.zone,
    serverName: data.serverName ?? 'Aarav',
    serviceMode: data.serviceMode,
    placedAt: data.timeLabel,
    estReadyMin: data.estReadyMin,
    estPlatingTime: data.estPlatingTime,
    estServedTime: data.estServedTime,
    paymentMethod: data.paymentMethod,
    paid: data.paymentStatus === 'Paid',
    tipRate: data.tipRate,
    note: data.note,
    items: (data.items || []).map((it) => ({
      dishId: it.dishId,
      name: it.name,
      qty: it.qty,
      price: it.price,
      station: it.station,
    })),
  };
}

interface StoreContextValue {
  route: RouteId;
  setRoute: (route: RouteId) => void;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  hasSeededDemo: boolean;
  seedingDemo: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  seedDemoData: () => Promise<void>;
  dishes: Dish[];
  cart: Record<string, number>;
  tipRate: number;
  setTipRate: (rate: number) => void;
  serviceMode: ServiceMode;
  setServiceMode: (mode: ServiceMode) => void;
  kitchenNote: string;
  setKitchenNote: (note: string) => void;
  addToCart: (dishId: string) => void;
  updateCartQty: (dishId: string, delta: number) => void;
  placeOrder: () => OrderRecord | null;
  reorderFromHistory: (order: OrderRecord) => void;
  tickets: KdsTicket[];
  toggleTicketItemReady: (ticketId: string, itemId: string) => void;
  startTicketPrep: (ticketId: string) => void;
  bumpTicket: (ticketId: string) => void;
  recallTicket: (ticketId: string) => void;
  tables: DiningTable[];
  updateTableStatus: (tableId: string, status: TableStatus) => void;
  reservations: Reservation[];
  addReservation: (res: Omit<Reservation, 'id' | 'seated'>) => Reservation;
  seatReservation: (resId: string) => void;
  orderHistory: OrderRecord[];
  markActiveOrderPaid: (method: string) => void;
  activeOrder: ActiveOrderState;
  staff: StaffMember[];
  updateStaffAssignment: (staffId: string, zone: string, status: 'On Shift' | 'On Break') => void;
  updateDish: (
    dishId: string,
    patch: { price?: number; spice?: SpiceLevel; available?: boolean; prepMinutes?: number; description?: string }
  ) => void;
  toggleDishStock: (dishId: string) => void;
  billing: BillingDefaults;
  updateBillingDefaults: (patch: Partial<BillingDefaults>) => void;
  cartCount: number;
  cartSubtotal: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<RouteId>('menu');
  const [localCart, setLocalCart] = useState<LocalCartState>(loadLocalCart);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pgReady, setPgReady] = useState<boolean | null>(null);
  const [hasSeededDemo, setHasSeededDemo] = useState(true);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const [dishes, setDishes] = useState<Dish[]>(INITIAL_DISHES);
  const [tickets, setTickets] = useState<KdsTicket[]>(INITIAL_KDS_TICKETS);
  const [tables, setTables] = useState<DiningTable[]>(INITIAL_TABLES);
  const [reservations, setReservations] = useState<Reservation[]>(INITIAL_RESERVATIONS);
  const [orderHistory, setOrderHistory] = useState<OrderRecord[]>(INITIAL_ORDER_HISTORY);
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [billing, setBilling] = useState<BillingDefaults>(INITIAL_BILLING_DEFAULTS);
  const [activeOrder, setActiveOrder] = useState<ActiveOrderState>(INITIAL_ACTIVE_ORDER);
  const [ticketCounter, setTicketCounter] = useState(411);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const orderDocMapRef = useRef<Map<string, { docId: string; data: FirestoreOrderDoc }>>(new Map());
  const pgOrderMapRef = useRef<Map<string, { id: string; paymentStatus: 'Paid' | 'Pending' }>>(new Map());
  const remoteReservationIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(localCart));
    } catch {
      // ignore storage errors
    }
  }, [localCart]);

  // 0. Check if PostgreSQL backend is active
  useEffect(() => {
    let active = true;
    void checkBackendHealth().then((health) => {
      if (!active) return;
      setPgReady(Boolean(health?.postgresReady));
    });
    return () => {
      active = false;
    };
  }, []);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setHasSeededDemo(true);
        setAuthReady(true);
        return;
      }
      const verified = Boolean(nextUser.emailVerified);
      let adminFlag = verified && nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
      if (!adminFlag && verified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          adminFlag = adminSnap.exists();
        } catch {
          adminFlag = false;
        }
      }
      setIsAdmin(adminFlag);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // 2. Public catalog & billing load (PostgreSQL primary, Firestore fallback)
  useEffect(() => {
    if (pgReady === null) return;
    let active = true;

    async function loadPublic() {
      if (pgReady) {
        const [pgDishes, pgBilling] = await Promise.all([pgFetchDishes(), pgFetchBilling()]);
        if (active && pgDishes && pgDishes.length > 0) setDishes(pgDishes);
        if (active && pgBilling) setBilling(pgBilling);
        return;
      }

      try {
        const dishSnap = await getDocs(query(collection(db, 'dishes'), limit(50)));
        if (active && !dishSnap.empty) {
          setDishes(dishSnap.docs.map((d) => d.data() as Dish));
        }
      } catch (err) {
        console.error('Public menu load skipped:', err);
      }
      try {
        const billingSnap = await getDoc(doc(db, 'settings', 'billing'));
        if (active && billingSnap.exists()) {
          const b = billingSnap.data() as BillingDefaults;
          setBilling({ currency: b.currency, gstRate: b.gstRate, defaultTipRate: b.defaultTipRate });
        }
      } catch (err) {
        console.error('Billing defaults load skipped:', err);
      }
    }

    void loadPublic();
    return () => {
      active = false;
    };
  }, [pgReady]);

  // 3. Authenticated PostgreSQL sync OR Firestore fallback
  useEffect(() => {
    if (pgReady === null || !authReady || !user) return;
    let active = true;

    if (pgReady) {
      setHasSeededDemo(true);
      async function loadFromPostgres() {
        const [pgOrders, pgRes] = await Promise.all([pgFetchOrders(), pgFetchReservations()]);
        if (!active) return;
        if (pgOrders && pgOrders.length > 0) {
          const map = new Map<string, { id: string; paymentStatus: 'Paid' | 'Pending' }>();
          pgOrders.forEach((o) => map.set(o.ticketId, { id: o.id, paymentStatus: o.paymentStatus }));
          pgOrderMapRef.current = map;
          setOrderHistory(pgOrders.map(mapPgOrderToRecord));
          setTickets(pgOrders.map(mapPgOrderToTicket));
          setActiveOrder(mapPgOrderToActiveOrder(pgOrders[0]));
        }
        if (pgRes && pgRes.length > 0) {
          remoteReservationIdsRef.current = new Set(pgRes.map((r) => r.id));
          setReservations(pgRes);
        }
        if (isAdmin) {
          const [pgTables, pgStaff] = await Promise.all([pgFetchTables(), pgFetchStaff()]);
          if (!active) return;
          if (pgTables && pgTables.length > 0) setTables(pgTables);
          if (pgStaff && pgStaff.length > 0) setStaff(pgStaff);
        }
      }
      void loadFromPostgres();
      return () => {
        active = false;
      };
    }

    // Firestore fallback when PostgreSQL is not active
    if (isAdmin) {
      void (async () => {
        try {
          const seedSnap = await getDoc(doc(db, 'meta', 'seedState'));
          if (active) setHasSeededDemo(seedSnap.exists());
        } catch {
          if (active) setHasSeededDemo(true);
        }
        try {
          const tablesSnap = await getDocs(query(collection(db, 'tables'), limit(50)));
          if (active && !tablesSnap.empty) setTables(tablesSnap.docs.map((d) => d.data() as DiningTable));
        } catch (error) {
          handleFirestoreError(error, OperationType.LIST, 'tables');
        }
        try {
          const staffSnap = await getDocs(query(collection(db, 'staff'), limit(50)));
          if (active && !staffSnap.empty) setStaff(staffSnap.docs.map((d) => d.data() as StaffMember));
        } catch (error) {
          handleFirestoreError(error, OperationType.LIST, 'staff');
        }
      })();
    }

    const ordersPath = 'orders';
    const ordersQuery = isAdmin
      ? query(collection(db, ordersPath), limit(50))
      : query(collection(db, ordersPath), where('ownerId', '==', user.uid), limit(50));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        if (snapshot.empty) return;
        const map = new Map<string, { docId: string; data: FirestoreOrderDoc }>();
        const remoteHistory: OrderRecord[] = [];
        const remoteTickets: KdsTicket[] = [];
        snapshot.docs.forEach((snapDoc) => {
          const data = snapDoc.data() as FirestoreOrderDoc;
          map.set(data.ticketId, { docId: snapDoc.id, data });
          remoteHistory.push(mapDocToOrderRecord(snapDoc.id, data));
          remoteTickets.push(mapDocToTicket(data));
        });
        orderDocMapRef.current = map;
        remoteHistory.sort((a, b) => b.id.localeCompare(a.id));
        remoteTickets.sort((a, b) => b.id.localeCompare(a.id));
        setOrderHistory(remoteHistory);
        setTickets(remoteTickets);
        const latestDoc = Array.from(map.values()).sort((a, b) =>
          b.data.ticketId.localeCompare(a.data.ticketId)
        )[0];
        if (latestDoc) setActiveOrder(mapDocToActiveOrder(latestDoc.data));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, ordersPath);
      }
    );

    const reservationsPath = 'reservations';
    const resQuery = isAdmin
      ? query(collection(db, reservationsPath), limit(50))
      : query(collection(db, reservationsPath), where('ownerId', '==', user.uid), limit(50));

    const unsubReservations = onSnapshot(
      resQuery,
      (snapshot) => {
        if (snapshot.empty) return;
        const ids = new Set<string>();
        const remoteRes: Reservation[] = snapshot.docs.map((snapDoc) => {
          ids.add(snapDoc.id);
          const data = snapDoc.data() as Omit<Reservation, 'id'>;
          return { id: snapDoc.id, ...data };
        });
        remoteReservationIdsRef.current = ids;
        setReservations(remoteRes);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, reservationsPath);
      }
    );

    return () => {
      active = false;
      unsubOrders();
      unsubReservations();
    };
  }, [pgReady, authReady, user, isAdmin]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(`Signed in as ${cred.user.displayName || cred.user.email || 'Guest'}.`);
    } catch (err) {
      console.error('Sign-in cancelled or failed:', err);
      showToast('Google sign-in was cancelled.');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    orderDocMapRef.current.clear();
    pgOrderMapRef.current.clear();
    remoteReservationIdsRef.current.clear();
    setTables(INITIAL_TABLES);
    setStaff(INITIAL_STAFF);
    setTickets(INITIAL_KDS_TICKETS);
    setOrderHistory(INITIAL_ORDER_HISTORY);
    setReservations(INITIAL_RESERVATIONS);
    setActiveOrder(INITIAL_ACTIVE_ORDER);
    showToast('Signed out.');
  }, [showToast]);

  const seedDemoData = useCallback(async () => {
    if (pgReady || !user || !isAdmin || !user.emailVerified || seedingDemo) return;
    setSeedingDemo(true);
    try {
      const sentinelRef = doc(db, 'meta', 'seedState');
      const existingSentinel = await getDoc(sentinelRef);
      if (existingSentinel.exists()) {
        setHasSeededDemo(true);
        showToast('Menu and floor data are already synced.');
        return;
      }

      const catalogBatch = writeBatch(db);
      INITIAL_DISHES.forEach((dish) => {
        catalogBatch.set(doc(db, 'dishes', dish.id), { ...dish, updatedAt: serverTimestamp() });
      });
      catalogBatch.set(doc(db, 'settings', 'billing'), { ...INITIAL_BILLING_DEFAULTS, updatedAt: serverTimestamp() });
      catalogBatch.set(sentinelRef, { seeded: true, seededBy: user.uid, seededAt: serverTimestamp() });
      await catalogBatch.commit();

      const tableBatch = writeBatch(db);
      INITIAL_TABLES.forEach((tbl) => {
        tableBatch.set(doc(db, 'tables', tbl.id), stripUndefined({ ...tbl, updatedAt: serverTimestamp() }));
      });
      await tableBatch.commit();

      const staffBatch = writeBatch(db);
      INITIAL_STAFF.forEach((member) => {
        staffBatch.set(doc(db, 'staff', member.id), stripUndefined({ ...member, updatedAt: serverTimestamp() }));
      });
      await staffBatch.commit();

      setDishes(INITIAL_DISHES);
      setTables(INITIAL_TABLES);
      setStaff(INITIAL_STAFF);
      setBilling(INITIAL_BILLING_DEFAULTS);
      setHasSeededDemo(true);
      showToast('Restaurant catalog, tables, and shifts synced.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'dishes/tables/staff');
    } finally {
      setSeedingDemo(false);
    }
  }, [pgReady, user, isAdmin, seedingDemo, showToast]);

  const addToCart = (dishId: string) => {
    setLocalCart((prev) => ({
      ...prev,
      cart: { ...prev.cart, [dishId]: (prev.cart[dishId] ?? 0) + 1 },
    }));
  };

  const updateCartQty = (dishId: string, delta: number) => {
    setLocalCart((prev) => {
      const next = (prev.cart[dishId] ?? 0) + delta;
      const nextCart = { ...prev.cart };
      if (next <= 0) delete nextCart[dishId];
      else nextCart[dishId] = next;
      return { ...prev, cart: nextCart };
    });
  };

  const setTipRate = (tipRate: number) => setLocalCart((prev) => ({ ...prev, tipRate }));
  const setServiceMode = (serviceMode: ServiceMode) => setLocalCart((prev) => ({ ...prev, serviceMode }));
  const setKitchenNote = (kitchenNote: string) => setLocalCart((prev) => ({ ...prev, kitchenNote }));

  const placeOrder = (): OrderRecord | null => {
    const entries = Object.entries(localCart.cart).filter(([, qty]) => qty > 0);
    if (entries.length === 0) return null;

    const items = entries
      .map(([dishId, qty]) => {
        const dish = dishes.find((d) => d.id === dishId);
        return dish ? { dish, qty } : null;
      })
      .filter((x): x is { dish: Dish; qty: number } => Boolean(x))
      .slice(0, 20);

    if (items.length === 0) return null;

    const subtotal = items.reduce((sum, { dish, qty }) => sum + dish.price * qty, 0);
    const gst = Math.round(subtotal * billing.gstRate);
    const tip = Math.round(subtotal * localCart.tipRate);
    const total = subtotal + gst + tip;
    const ticketNum = ticketCounter;
    const ticketId = `#DD-${ticketNum}`;
    const docId = `dd-${Date.now()}-${ticketNum}`;

    const now = new Date();
    const dateLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const timeLabel = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const estReadyMin = Math.max(...items.map((i) => i.dish.prepMinutes), 12);
    const estPlating = new Date(now.getTime() + estReadyMin * 60000).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    const estServed = new Date(now.getTime() + (estReadyMin + 2) * 60000).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    const cleanNote = localCart.kitchenNote.trim().slice(0, 240);
    const tableName = localCart.serviceMode === 'Dine-In' ? 'Table 12' : localCart.serviceMode;
    const zoneOrMeta =
      localCart.serviceMode === 'Dine-In'
        ? 'Courtyard · Server: Aarav'
        : localCart.serviceMode === 'Pickup'
        ? `Counter Pickup · ${user?.displayName || 'Guest'}`
        : 'Express Delivery · Order App';

    const newTicket: KdsTicket = {
      id: ticketId,
      tableLabel: tableName,
      serviceMode: localCart.serviceMode,
      zoneOrMeta,
      serverName: 'Aarav',
      elapsed: '00:15',
      priority: 'new',
      statusLabel: 'Just fired',
      started: false,
      bumped: false,
      items: items.map(({ dish, qty }, idx) => ({
        id: `t${ticketNum}-${idx}`,
        dishId: dish.id,
        name: dish.name,
        qty,
        station: dish.station,
        ready: false,
        note: idx === 0 && cleanNote ? cleanNote : undefined,
      })),
    };

    const newHistory: OrderRecord = {
      id: ticketId,
      invoiceId: `INV-${ticketNum}`,
      dateLabel,
      timeLabel,
      serviceMode: localCart.serviceMode,
      locationLabel: localCart.serviceMode === 'Dine-In' ? 'Table 12' : 'Counter',
      paymentMethod: 'Pending',
      paymentStatus: 'Pending',
      subtotal,
      gst,
      tip,
      total,
      gstin: '27AABCS1429B1Z5',
      items: items.map(({ dish, qty }) => ({ dishId: dish.id, name: dish.name, qty, price: dish.price })),
    };

    const newActive: ActiveOrderState = {
      ticketId,
      tableName,
      zone: 'Courtyard',
      serverName: 'Aarav',
      serviceMode: localCart.serviceMode,
      placedAt: timeLabel,
      estReadyMin,
      estPlatingTime: `~${estPlating}`,
      estServedTime: `~${estServed}`,
      paymentMethod: 'UPI',
      paid: false,
      tipRate: localCart.tipRate,
      note: cleanNote,
      items: items.map(({ dish, qty }) => ({
        dishId: dish.id,
        name: dish.name,
        qty,
        price: dish.price,
        station: dish.station,
      })),
    };

    setTicketCounter((c) => c + 1);
    setTickets((prev) => [newTicket, ...prev]);
    setOrderHistory((prev) => [newHistory, ...prev]);
    setActiveOrder(newActive);
    setLocalCart((prev) => ({ ...prev, kitchenNote: '' }));
    setTables((prev) =>
      prev.map((t) =>
        t.id === 't12'
          ? {
              ...t,
              status: 'Occupied',
              ticketId,
              elapsed: '1m',
              amount: total,
              meta: `Ticket ${ticketId} · Server: Aarav · ${localCart.serviceMode} · ₹${total.toLocaleString('en-IN')}`,
            }
          : t
      )
    );
    setDishes((prev) =>
      prev.map((d) => {
        const hit = items.find((i) => i.dish.id === d.id);
        return hit ? { ...d, ordersToday: d.ordersToday + hit.qty } : d;
      })
    );

    if (user && user.emailVerified) {
      if (pgReady) {
        void pgCreateOrder({
          serviceMode: localCart.serviceMode,
          tipRate: localCart.tipRate,
          note: cleanNote,
          items: items.map(({ dish, qty }) => ({ dishId: dish.id, qty })),
        }).then((created) => {
          if (created) {
            pgOrderMapRef.current.set(created.ticketId, { id: created.id, paymentStatus: 'Pending' });
            void pgFetchOrders().then((fresh) => {
              if (!fresh || fresh.length === 0) return;
              const map = new Map<string, { id: string; paymentStatus: 'Paid' | 'Pending' }>();
              fresh.forEach((o) => map.set(o.ticketId, { id: o.id, paymentStatus: o.paymentStatus }));
              pgOrderMapRef.current = map;
              setOrderHistory(fresh.map(mapPgOrderToRecord));
              setTickets(fresh.map(mapPgOrderToTicket));
              setActiveOrder(mapPgOrderToActiveOrder(fresh[0]));
            });
          }
        });
      } else {
        const payload = stripUndefined<FirestoreOrderDoc>({
          ownerId: user.uid,
          ticketId,
          invoiceId: `INV-${ticketNum}`,
          dateLabel,
          timeLabel,
          serviceMode: localCart.serviceMode,
          locationLabel: localCart.serviceMode === 'Dine-In' ? 'Table 12' : 'Counter',
          tableName,
          zone: 'Courtyard',
          zoneOrMeta,
          serverName: 'Aarav',
          elapsed: '00:15',
          kdsPriority: 'new',
          kdsStatusLabel: 'Just fired',
          started: false,
          bumped: false,
          paymentMethod: 'Pending',
          paymentStatus: 'Pending',
          subtotal,
          gst,
          tip,
          tipRate: localCart.tipRate,
          total,
          gstin: '27AABCS1429B1Z5',
          estReadyMin,
          estPlatingTime: `~${estPlating}`,
          estServedTime: `~${estServed}`,
          note: cleanNote,
          items: items.map(({ dish, qty }, idx) =>
            stripUndefined({
              id: `t${ticketNum}-${idx}`,
              dishId: dish.id,
              name: dish.name,
              qty,
              price: dish.price,
              station: dish.station,
              ready: false,
              note: idx === 0 && cleanNote ? cleanNote : undefined,
            })
          ),
          createdAt: serverTimestamp() as FieldValue,
          updatedAt: serverTimestamp() as FieldValue,
        });

        orderDocMapRef.current.set(ticketId, { docId, data: payload });
        void setDoc(doc(db, 'orders', docId), payload).catch((error) => {
          handleFirestoreError(error, OperationType.CREATE, `orders/${docId}`);
        });
      }
    } else {
      showToast('Order placed! Sign in with Google to save & track across devices.');
    }

    return newHistory;
  };

  const reorderFromHistory = (order: OrderRecord) => {
    setLocalCart((prev) => {
      const nextCart = { ...prev.cart };
      order.items.forEach((item) => {
        nextCart[item.dishId] = (nextCart[item.dishId] ?? 0) + item.qty;
      });
      return { ...prev, cart: nextCart };
    });
    showToast(`Items from ${order.id} added to your active cart.`);
  };

  const toggleTicketItemReady = (ticketId: string, itemId: string) => {
    let nextReady = false;
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              items: t.items.map((it) => {
                if (it.id !== itemId) return it;
                nextReady = !it.ready;
                return { ...it, ready: nextReady };
              }),
            }
          : t
      )
    );
    if (!user || !isAdmin) return;
    if (pgReady) {
      const pgEntry = pgOrderMapRef.current.get(ticketId);
      if (pgEntry) void pgToggleOrderItem(pgEntry.id, itemId, nextReady);
    } else {
      const entry = orderDocMapRef.current.get(ticketId);
      if (entry) {
        const updatedItems = entry.data.items.map((it) => (it.id === itemId ? { ...it, ready: nextReady } : it));
        entry.data = { ...entry.data, items: updatedItems };
        void updateDoc(doc(db, 'orders', entry.docId), { items: updatedItems, updatedAt: serverTimestamp() }).catch(
          (error) => handleFirestoreError(error, OperationType.UPDATE, `orders/${entry.docId}`)
        );
      }
    }
  };

  const startTicketPrep = (ticketId: string) => {
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? { ...t, started: true, priority: t.priority === 'new' ? 'normal' : t.priority, statusLabel: 'In Prep' }
          : t
      )
    );
    if (!user || !isAdmin) return;
    if (pgReady) {
      const pgEntry = pgOrderMapRef.current.get(ticketId);
      if (pgEntry) void pgUpdateOrder(pgEntry.id, { started: true, kdsPriority: 'normal', kdsStatusLabel: 'In Prep' });
    } else {
      const entry = orderDocMapRef.current.get(ticketId);
      if (entry) {
        const nextPriority = entry.data.kdsPriority === 'new' ? 'normal' : entry.data.kdsPriority;
        entry.data = { ...entry.data, started: true, kdsPriority: nextPriority, kdsStatusLabel: 'In Prep' };
        void updateDoc(doc(db, 'orders', entry.docId), {
          started: true,
          kdsPriority: nextPriority,
          kdsStatusLabel: 'In Prep',
          updatedAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.UPDATE, `orders/${entry.docId}`));
      }
    }
  };

  const bumpTicket = (ticketId: string) => {
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? { ...t, bumped: true, statusLabel: 'Bumped to Expo', items: t.items.map((i) => ({ ...i, ready: true })) }
          : t
      )
    );
    if (!user || !isAdmin) return;
    if (pgReady) {
      const pgEntry = pgOrderMapRef.current.get(ticketId);
      if (pgEntry) void pgUpdateOrder(pgEntry.id, { bumped: true, kdsStatusLabel: 'Bumped to Expo' });
    } else {
      const entry = orderDocMapRef.current.get(ticketId);
      if (entry) {
        const nextItems = entry.data.items.map((i) => ({ ...i, ready: true }));
        entry.data = { ...entry.data, bumped: true, kdsStatusLabel: 'Bumped to Expo', items: nextItems };
        void updateDoc(doc(db, 'orders', entry.docId), {
          bumped: true,
          kdsStatusLabel: 'Bumped to Expo',
          items: nextItems,
          updatedAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.UPDATE, `orders/${entry.docId}`));
      }
    }
  };

  const recallTicket = (ticketId: string) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, bumped: false, statusLabel: 'Recalled' } : t))
    );
    if (!user || !isAdmin) return;
    if (pgReady) {
      const pgEntry = pgOrderMapRef.current.get(ticketId);
      if (pgEntry) void pgUpdateOrder(pgEntry.id, { bumped: false, kdsStatusLabel: 'Recalled' });
    } else {
      const entry = orderDocMapRef.current.get(ticketId);
      if (entry) {
        entry.data = { ...entry.data, bumped: false, kdsStatusLabel: 'Recalled' };
        void updateDoc(doc(db, 'orders', entry.docId), {
          bumped: false,
          kdsStatusLabel: 'Recalled',
          updatedAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.UPDATE, `orders/${entry.docId}`));
      }
    }
  };

  const updateTableStatus = (tableId: string, status: TableStatus) => {
    let nextMeta = '';
    setTables((prev) =>
      prev.map((t) => {
        if (t.id !== tableId) return t;
        let meta = t.meta;
        if (status === 'Available') meta = 'Cleared and ready for walk-in seating';
        else if (status === 'Check Dropped')
          meta = `Check dropped · ${t.amount ? `₹${t.amount.toLocaleString('en-IN')}` : 'Awaiting payment'}`;
        else if (status === 'Occupied') meta = `Seated · Server: ${t.server ?? 'Aarav'}`;
        nextMeta = meta;
        return { ...t, status, meta };
      })
    );
    if (!user || !isAdmin) return;
    if (pgReady) {
      void pgUpdateTable(tableId, { status, ...(nextMeta ? { meta: nextMeta } : {}) });
    } else if (hasSeededDemo) {
      void updateDoc(doc(db, 'tables', tableId), {
        status,
        ...(nextMeta ? { meta: nextMeta } : {}),
        updatedAt: serverTimestamp(),
      }).catch((error) => handleFirestoreError(error, OperationType.UPDATE, `tables/${tableId}`));
    }
  };

  const addReservation = (res: Omit<Reservation, 'id' | 'seated'>): Reservation => {
    const tableCode = res.zone === 'Courtyard' ? 'T12' : res.zone === 'Main Dining' ? 'T6' : 'T9';
    const tempId = `res-${Date.now()}`;
    const cleanName = (res.guestName.trim() || 'Guest Party').slice(0, 80);
    const cleanPhone = (res.phone.trim() || '+91 00000 00000').slice(0, 30);
    const cleanNote = (res.note ?? '').trim().slice(0, 240);
    const safeParty = Math.min(20, Math.max(1, res.partySize));

    const created: Reservation = {
      id: tempId,
      guestName: cleanName,
      phone: cleanPhone,
      partySize: safeParty,
      date: res.date.slice(0, 40),
      time: res.time.slice(0, 24),
      zone: res.zone,
      assignedTable: tableCode,
      note: cleanNote,
      seated: false,
    };

    setReservations((prev) => [created, ...prev]);

    if (user && user.emailVerified) {
      if (pgReady) {
        void pgCreateReservation({
          guestName: created.guestName,
          phone: created.phone,
          partySize: created.partySize,
          date: created.date,
          time: created.time,
          zone: created.zone,
          note: cleanNote,
        }).then((saved) => {
          if (!saved) return;
          remoteReservationIdsRef.current.add(saved.id);
          setReservations((prev) => prev.map((r) => (r.id === tempId ? saved : r)));
        });
      } else {
        remoteReservationIdsRef.current.add(tempId);
        void setDoc(doc(db, 'reservations', tempId), {
          ownerId: user.uid,
          guestName: created.guestName,
          phone: created.phone,
          partySize: created.partySize,
          date: created.date,
          time: created.time,
          zone: created.zone,
          assignedTable: tableCode,
          note: cleanNote,
          seated: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.CREATE, `reservations/${tempId}`));
      }
    } else {
      showToast('Reserved locally. Sign in with Google to save your booking.');
    }

    return created;
  };

  const seatReservation = (resId: string) => {
    const target = reservations.find((r) => r.id === resId);
    setReservations((prev) => prev.map((r) => (r.id === resId ? { ...r, seated: true } : r)));
    if (target) {
      setTables((prev) =>
        prev.map((t) =>
          t.name.replace('Table ', 'T') === target.assignedTable
            ? { ...t, status: 'Occupied', meta: `Seated ${target.guestName} (${target.partySize} guests)` }
            : t
        )
      );
    }
    if (!user || !isAdmin || !remoteReservationIdsRef.current.has(resId)) return;
    if (pgReady) {
      void pgUpdateReservation(resId, { seated: true });
    } else {
      void updateDoc(doc(db, 'reservations', resId), { seated: true, updatedAt: serverTimestamp() }).catch(
        (error) => handleFirestoreError(error, OperationType.UPDATE, `reservations/${resId}`)
      );
    }
  };

  const markActiveOrderPaid = (method: string) => {
    const ticketId = activeOrder.ticketId;
    setActiveOrder((prev) => ({ ...prev, paid: true, paymentMethod: method }));
    setOrderHistory((prev) =>
      prev.map((ord) => (ord.id === ticketId ? { ...ord, paymentStatus: 'Paid', paymentMethod: method } : ord))
    );
    if (!user || !user.emailVerified) return;
    if (pgReady) {
      const pgEntry = pgOrderMapRef.current.get(ticketId);
      if (pgEntry && pgEntry.paymentStatus === 'Pending') {
        pgEntry.paymentStatus = 'Paid';
        void pgUpdateOrder(pgEntry.id, { paymentStatus: 'Paid', paymentMethod: method });
      }
    } else {
      const entry = orderDocMapRef.current.get(ticketId);
      if (entry && entry.data.paymentStatus === 'Pending') {
        entry.data = { ...entry.data, paymentStatus: 'Paid', paymentMethod: method };
        void updateDoc(doc(db, 'orders', entry.docId), {
          paymentStatus: 'Paid',
          paymentMethod: method,
          updatedAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.UPDATE, `orders/${entry.docId}`));
      }
    }
  };

  const updateStaffAssignment = (staffId: string, zone: string, status: 'On Shift' | 'On Break') => {
    setStaff((prev) => prev.map((m) => (m.id === staffId ? { ...m, zone, status, tablesLabel: undefined } : m)));
    if (!user || !isAdmin) return;
    if (pgReady) {
      void pgUpdateStaff(staffId, { zone, status });
    } else if (hasSeededDemo) {
      void updateDoc(doc(db, 'staff', staffId), { zone, status, updatedAt: serverTimestamp() }).catch((error) =>
        handleFirestoreError(error, OperationType.UPDATE, `staff/${staffId}`)
      );
    }
  };

  const updateDish = (
    dishId: string,
    patch: { price?: number; spice?: SpiceLevel; available?: boolean; prepMinutes?: number; description?: string }
  ) => {
    setDishes((prev) => prev.map((d) => (d.id === dishId ? { ...d, ...patch } : d)));
    if (!user || !isAdmin) return;
    if (pgReady) {
      void pgUpdateDish(dishId, patch);
    } else if (hasSeededDemo) {
      void updateDoc(doc(db, 'dishes', dishId), stripUndefined({ ...patch, updatedAt: serverTimestamp() })).catch(
        (error) => handleFirestoreError(error, OperationType.UPDATE, `dishes/${dishId}`)
      );
    }
  };

  const toggleDishStock = (dishId: string) => {
    const target = dishes.find((d) => d.id === dishId);
    if (!target) return;
    const nextAvailable = !target.available;
    setDishes((prev) => prev.map((d) => (d.id === dishId ? { ...d, available: nextAvailable } : d)));
    if (!user || !isAdmin) return;
    if (pgReady) {
      void pgUpdateDish(dishId, { available: nextAvailable });
    } else if (hasSeededDemo) {
      void updateDoc(doc(db, 'dishes', dishId), { available: nextAvailable, updatedAt: serverTimestamp() }).catch(
        (error) => handleFirestoreError(error, OperationType.UPDATE, `dishes/${dishId}`)
      );
    }
  };

  const updateBillingDefaults = (patch: Partial<BillingDefaults>) => {
    const next = { ...billing, ...patch };
    setBilling(next);
    if (!user || !isAdmin) return;
    if (pgReady) {
      void pgUpdateBilling(next);
    } else {
      void setDoc(doc(db, 'settings', 'billing'), {
        currency: next.currency,
        gstRate: next.gstRate,
        defaultTipRate: next.defaultTipRate,
        updatedAt: serverTimestamp(),
      }).catch((error) => handleFirestoreError(error, OperationType.WRITE, 'settings/billing'));
    }
  };

  const { cartCount, cartSubtotal } = useMemo(() => {
    let count = 0;
    let subtotal = 0;
    Object.entries(localCart.cart).forEach(([id, qty]) => {
      if (qty <= 0) return;
      const dish = dishes.find((d) => d.id === id);
      if (!dish) return;
      count += qty;
      subtotal += dish.price * qty;
    });
    return { cartCount: count, cartSubtotal: subtotal };
  }, [localCart.cart, dishes]);

  return (
    <StoreContext.Provider
      value={{
        route,
        setRoute,
        user,
        authReady,
        isAdmin,
        hasSeededDemo,
        seedingDemo,
        signInWithGoogle,
        signOutUser,
        seedDemoData,
        dishes,
        cart: localCart.cart,
        tipRate: localCart.tipRate,
        setTipRate,
        serviceMode: localCart.serviceMode,
        setServiceMode,
        kitchenNote: localCart.kitchenNote,
        setKitchenNote,
        addToCart,
        updateCartQty,
        placeOrder,
        reorderFromHistory,
        tickets,
        toggleTicketItemReady,
        startTicketPrep,
        bumpTicket,
        recallTicket,
        tables,
        updateTableStatus,
        reservations,
        addReservation,
        seatReservation,
        orderHistory,
        markActiveOrderPaid,
        activeOrder,
        staff,
        updateStaffAssignment,
        updateDish,
        toggleDishStock,
        billing,
        updateBillingDefaults,
        cartCount,
        cartSubtotal,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

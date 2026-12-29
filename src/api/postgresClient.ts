import { auth } from '../firebase';
import type {
  ActiveOrderState,
  BillingDefaults,
  DiningTable,
  Dish,
  KdsTicket,
  OrderRecord,
  Reservation,
  SeatingZone,
  ServiceMode,
  SpiceLevel,
  StaffMember,
  TableStatus,
} from '../types';

export interface PgHealthResponse {
  ok: boolean;
  runtime: string;
  postgresConfigured: boolean;
  postgresReady?: boolean;
}

export interface PgOrderRow {
  id: string;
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
  serverName?: string | null;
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
    note?: string | null;
  }[];
}

export interface PgReservationRow {
  id: string;
  guestName: string;
  phone: string;
  partySize: number;
  dateLabel: string;
  timeLabel: string;
  zone: SeatingZone;
  assignedTable: string;
  note: string;
  seated: boolean;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return { 'Content-Type': 'application/json' };
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function checkBackendHealth(): Promise<PgHealthResponse | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    return (await res.json()) as PgHealthResponse;
  } catch {
    return null;
  }
}

export async function pgFetchDishes(): Promise<Dish[] | null> {
  const res = await fetch('/api/dishes');
  if (!res.ok) return null;
  return (await res.json()) as Dish[];
}

export async function pgFetchBilling(): Promise<BillingDefaults | null> {
  const res = await fetch('/api/billing');
  if (!res.ok) return null;
  return (await res.json()) as BillingDefaults;
}

export async function pgFetchTables(): Promise<DiningTable[] | null> {
  const res = await fetch('/api/tables', { headers: await getAuthHeaders() });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<DiningTable & { serverName?: string | null }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    zone: r.zone,
    seats: r.seats,
    status: r.status,
    ticketId: r.ticketId ?? undefined,
    server: r.serverName ?? r.server ?? undefined,
    elapsed: r.elapsed ?? undefined,
    amount: r.amount ?? undefined,
    meta: r.meta,
  }));
}

export async function pgFetchStaff(): Promise<StaffMember[] | null> {
  const res = await fetch('/api/staff', { headers: await getAuthHeaders() });
  if (!res.ok) return null;
  const rows = (await res.json()) as StaffMember[];
  return rows.map((m) => ({
    ...m,
    tablesLabel: m.tablesLabel ?? undefined,
  }));
}

export async function pgFetchOrders(): Promise<PgOrderRow[] | null> {
  const res = await fetch('/api/orders', { headers: await getAuthHeaders() });
  if (!res.ok) return null;
  return (await res.json()) as PgOrderRow[];
}

export async function pgCreateOrder(input: {
  serviceMode: ServiceMode;
  tipRate: number;
  note: string;
  items: { dishId: string; qty: number }[];
}): Promise<{ id: string; ticketId: string } | null> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: await getAuthHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) return null;
  return (await res.json()) as { id: string; ticketId: string };
}

export async function pgUpdateOrder(
  orderId: string,
  patch: {
    kdsStatusLabel?: string;
    kdsPriority?: 'normal' | 'rush' | 'new';
    started?: boolean;
    bumped?: boolean;
    paymentStatus?: 'Paid' | 'Pending';
    paymentMethod?: string;
  }
): Promise<boolean> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: await getAuthHeaders(),
    body: JSON.stringify(patch),
  });
  return res.ok;
}

export async function pgToggleOrderItem(
  orderId: string,
  itemId: string,
  ready: boolean
): Promise<boolean> {
  const res = await fetch(
    `/api/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: 'PATCH',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ ready }),
    }
  );
  return res.ok;
}

export async function pgFetchReservations(): Promise<Reservation[] | null> {
  const res = await fetch('/api/reservations', { headers: await getAuthHeaders() });
  if (!res.ok) return null;
  const rows = (await res.json()) as PgReservationRow[];
  return rows.map((r) => ({
    id: r.id,
    guestName: r.guestName,
    phone: r.phone,
    partySize: r.partySize,
    date: r.dateLabel,
    time: r.timeLabel,
    zone: r.zone,
    assignedTable: r.assignedTable || undefined,
    note: r.note || undefined,
    seated: r.seated,
  }));
}

export async function pgCreateReservation(input: {
  guestName: string;
  phone: string;
  partySize: number;
  date: string;
  time: string;
  zone: SeatingZone;
  note: string;
}): Promise<Reservation | null> {
  const res = await fetch('/api/reservations', {
    method: 'POST',
    headers: await getAuthHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) return null;
  const r = (await res.json()) as PgReservationRow;
  return {
    id: r.id,
    guestName: r.guestName,
    phone: r.phone,
    partySize: r.partySize,
    date: r.dateLabel,
    time: r.timeLabel,
    zone: r.zone,
    assignedTable: r.assignedTable || undefined,
    note: r.note || undefined,
    seated: r.seated,
  };
}

export async function pgUpdateReservation(
  id: string,
  patch: { seated?: boolean; assignedTable?: string }
): Promise<boolean> {
  const res = await fetch(`/api/reservations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getAuthHeaders(),
    body: JSON.stringify(patch),
  });
  return res.ok;
}

export async function pgUpdateTable(
  id: string,
  patch: { status: TableStatus; meta?: string }
): Promise<boolean> {
  const res = await fetch(`/api/tables/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getAuthHeaders(),
    body: JSON.stringify(patch),
  });
  return res.ok;
}

export async function pgUpdateStaff(
  id: string,
  patch: { zone: string; status: 'On Shift' | 'On Break' }
): Promise<boolean> {
  const res = await fetch(`/api/staff/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getAuthHeaders(),
    body: JSON.stringify(patch),
  });
  return res.ok;
}

export async function pgUpdateDish(
  id: string,
  patch: { price?: number; spice?: SpiceLevel; available?: boolean; prepMinutes?: number; description?: string }
): Promise<boolean> {
  const res = await fetch(`/api/dishes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await getAuthHeaders(),
    body: JSON.stringify(patch),
  });
  return res.ok;
}

export async function pgUpdateBilling(billing: BillingDefaults): Promise<boolean> {
  const res = await fetch('/api/billing', {
    method: 'PUT',
    headers: await getAuthHeaders(),
    body: JSON.stringify(billing),
  });
  return res.ok;
}

export function mapPgOrderToRecord(row: PgOrderRow): OrderRecord {
  return {
    id: row.ticketId,
    invoiceId: row.invoiceId,
    dateLabel: row.dateLabel,
    timeLabel: row.timeLabel,
    serviceMode: row.serviceMode,
    locationLabel: row.locationLabel,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    subtotal: row.subtotal,
    gst: row.gst,
    tip: row.tip,
    total: row.total,
    gstin: row.gstin,
    items: row.items.map((it) => ({
      dishId: it.dishId,
      name: it.name,
      qty: it.qty,
      price: it.price,
    })),
  };
}

export function mapPgOrderToTicket(row: PgOrderRow): KdsTicket {
  return {
    id: row.ticketId,
    tableLabel: row.tableName,
    serviceMode: row.serviceMode,
    zoneOrMeta: row.zoneOrMeta,
    serverName: row.serverName ?? undefined,
    elapsed: row.elapsed,
    priority: row.kdsPriority,
    statusLabel: row.kdsStatusLabel,
    started: row.started,
    bumped: row.bumped,
    items: row.items.map((it) => ({
      id: it.id,
      dishId: it.dishId,
      name: it.name,
      qty: it.qty,
      station: it.station,
      ready: it.ready,
      note: it.note ?? undefined,
    })),
  };
}

export function mapPgOrderToActiveOrder(row: PgOrderRow): ActiveOrderState {
  return {
    ticketId: row.ticketId,
    tableName: row.tableName,
    zone: row.zone,
    serverName: row.serverName ?? 'Aarav',
    serviceMode: row.serviceMode,
    placedAt: row.timeLabel,
    estReadyMin: row.estReadyMin,
    estPlatingTime: row.estPlatingTime,
    estServedTime: row.estServedTime,
    paymentMethod: row.paymentMethod,
    paid: row.paymentStatus === 'Paid',
    tipRate: row.tipRate,
    note: row.note,
    items: row.items.map((it) => ({
      dishId: it.dishId,
      name: it.name,
      qty: it.qty,
      price: it.price,
      station: it.station,
    })),
  };
}

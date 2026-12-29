import {
  INITIAL_BILLING_DEFAULTS,
  INITIAL_DISHES,
  INITIAL_STAFF,
  INITIAL_TABLES,
} from '../data/seed.ts';
import { getDb, getPool } from './index.ts';
import { billingSettings, diningTables, dishes, staffMembers } from './schema.ts';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admins (
    uid TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE TABLE IF NOT EXISTS dishes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    description TEXT NOT NULL,
    short_description TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL,
    spice TEXT NOT NULL,
    prep_minutes INTEGER NOT NULL,
    diet_label TEXT NOT NULL,
    diet_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    station TEXT NOT NULL,
    image TEXT NOT NULL,
    available BOOLEAN NOT NULL DEFAULT TRUE,
    orders_today INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE INDEX IF NOT EXISTS dishes_category_idx ON dishes (category);`,
  `CREATE TABLE IF NOT EXISTS dining_tables (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    zone TEXT NOT NULL,
    seats INTEGER NOT NULL,
    status TEXT NOT NULL,
    ticket_id TEXT,
    server_name TEXT,
    elapsed TEXT,
    amount INTEGER,
    meta TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    ticket_id TEXT NOT NULL UNIQUE,
    invoice_id TEXT NOT NULL,
    date_label TEXT NOT NULL,
    time_label TEXT NOT NULL,
    service_mode TEXT NOT NULL,
    location_label TEXT NOT NULL,
    table_name TEXT NOT NULL,
    zone TEXT NOT NULL,
    zone_or_meta TEXT NOT NULL,
    server_name TEXT,
    elapsed TEXT NOT NULL DEFAULT '00:15',
    kds_priority TEXT NOT NULL DEFAULT 'new',
    kds_status_label TEXT NOT NULL DEFAULT 'Just fired',
    started BOOLEAN NOT NULL DEFAULT FALSE,
    bumped BOOLEAN NOT NULL DEFAULT FALSE,
    payment_method TEXT NOT NULL DEFAULT 'Pending',
    payment_status TEXT NOT NULL DEFAULT 'Pending',
    subtotal INTEGER NOT NULL,
    gst INTEGER NOT NULL,
    tip INTEGER NOT NULL,
    tip_rate NUMERIC(4,3) NOT NULL DEFAULT 0.100,
    total INTEGER NOT NULL,
    gstin TEXT NOT NULL,
    est_ready_min INTEGER NOT NULL,
    est_plating_time TEXT NOT NULL,
    est_served_time TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE INDEX IF NOT EXISTS orders_owner_idx ON orders (owner_id);`,
  `CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at);`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    qty INTEGER NOT NULL,
    price INTEGER NOT NULL,
    station TEXT NOT NULL,
    ready BOOLEAN NOT NULL DEFAULT FALSE,
    note TEXT
  );`,
  `CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);`,
  `CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    guest_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    party_size INTEGER NOT NULL,
    date_label TEXT NOT NULL,
    time_label TEXT NOT NULL,
    zone TEXT NOT NULL,
    assigned_table TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    seated BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE INDEX IF NOT EXISTS reservations_owner_idx ON reservations (owner_id);`,
  `CREATE TABLE IF NOT EXISTS staff_members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    initials TEXT NOT NULL,
    role TEXT NOT NULL,
    department TEXT NOT NULL,
    zone TEXT NOT NULL,
    tables_label TEXT,
    shift TEXT NOT NULL,
    status TEXT NOT NULL,
    avatar_tone TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE TABLE IF NOT EXISTS billing_settings (
    id TEXT PRIMARY KEY,
    currency TEXT NOT NULL DEFAULT 'INR (₹)',
    gst_rate NUMERIC(4,3) NOT NULL DEFAULT 0.050,
    default_tip_rate NUMERIC(4,3) NOT NULL DEFAULT 0.100,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
];

export async function ensurePostgresSchemaAndSeed(): Promise<{ ok: boolean; error?: string }> {
  const pool = getPool();
  const db = getDb();
  if (!pool || !db) {
    return { ok: false, error: 'DATABASE_URL not configured' };
  }

  try {
    for (const stmt of SCHEMA_STATEMENTS) {
      await pool.query(stmt);
    }

    // Seed core catalog, tables, staff, and billing idempotently if missing
    await db.transaction(async (tx) => {
      for (const d of INITIAL_DISHES) {
        await tx
          .insert(dishes)
          .values({
            id: d.id,
            name: d.name,
            shortName: d.shortName,
            description: d.description,
            shortDescription: d.shortDescription,
            category: d.category,
            price: d.price,
            spice: d.spice,
            prepMinutes: d.prepMinutes,
            dietLabel: d.dietLabel,
            dietTags: d.dietTags,
            station: d.station,
            image: d.image,
            available: d.available,
            ordersToday: d.ordersToday,
          })
          .onConflictDoNothing();
      }
      for (const t of INITIAL_TABLES) {
        await tx
          .insert(diningTables)
          .values({
            id: t.id,
            name: t.name,
            zone: t.zone,
            seats: t.seats,
            status: t.status,
            ticketId: t.ticketId ?? null,
            serverName: t.server ?? null,
            elapsed: t.elapsed ?? null,
            amount: t.amount ?? null,
            meta: t.meta,
          })
          .onConflictDoNothing();
      }
      for (const s of INITIAL_STAFF) {
        await tx
          .insert(staffMembers)
          .values({
            id: s.id,
            name: s.name,
            initials: s.initials,
            role: s.role,
            department: s.department,
            zone: s.zone,
            tablesLabel: s.tablesLabel ?? null,
            shift: s.shift,
            status: s.status,
            avatarTone: s.avatarTone,
          })
          .onConflictDoNothing();
      }
      await tx
        .insert(billingSettings)
        .values({
          id: 'billing',
          currency: INITIAL_BILLING_DEFAULTS.currency,
          gstRate: INITIAL_BILLING_DEFAULTS.gstRate.toFixed(3),
          defaultTipRate: INITIAL_BILLING_DEFAULTS.defaultTipRate.toFixed(3),
        })
        .onConflictDoNothing();
    });

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('PostgreSQL schema bootstrap failed:', message);
    return { ok: false, error: 'Schema initialization failed' };
  }
}

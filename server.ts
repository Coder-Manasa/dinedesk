import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { and, desc, eq, inArray } from 'drizzle-orm';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  INITIAL_BILLING_DEFAULTS,
  INITIAL_DISHES,
  INITIAL_STAFF,
  INITIAL_TABLES,
} from './src/data/seed.ts';
import { ensurePostgresSchemaAndSeed } from './src/db/bootstrap.ts';
import { getDb, isPostgresConfigured } from './src/db/index.ts';
import {
  admins,
  billingSettings,
  diningTables,
  dishes,
  orderItems,
  orders,
  reservations,
  staffMembers,
} from './src/db/schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = 'manasakm549@gmail.com';
const SAFE_ID = /^[a-zA-Z0-9_\-]{1,128}$/;

interface AuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
  isAdmin?: boolean;
}

// Cache Google's public Firebase x509 signing certificates in memory
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = certs;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<AuthUser | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;

  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(cert, base64UrlDecode(sigB64));
  if (!validSig) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${firebaseConfig.projectId}`;
  if (
    payload.aud !== firebaseConfig.projectId ||
    payload.iss !== expectedIss ||
    typeof payload.sub !== 'string' ||
    !SAFE_ID.test(payload.sub) ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    return null;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}

async function checkIsAdmin(user: AuthUser): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (user.email === ADMIN_EMAIL) return true;
  const db = getDb();
  if (!db) return false;
  const rows = await db.select({ uid: admins.uid }).from(admins).where(eq(admins.uid, user.uid)).limit(1);
  return rows.length > 0;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  try {
    const user = await verifyFirebaseIdToken(token);
    if (!user || !user.emailVerified) {
      res.status(401).json({ error: 'Invalid or unverified authentication token.' });
      return;
    }
    req.authUser = user;
    req.isAdmin = await checkIsAdmin(user);
    next();
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  void requireAuth(req, res, () => {
    if (!req.isAdmin) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    next();
  });
}

function requireDb(res: Response) {
  const db = getDb();
  if (!db) {
    res.status(503).json({
      error: 'PostgreSQL DATABASE_URL is not configured on the server.',
    });
    return null;
  }
  return db;
}

// ---- Zod Request Schemas ----
const dishPatchSchema = z.object({
  price: z.number().int().min(1).max(50000).optional(),
  spice: z.enum(['Mild', 'Medium', 'Hot', 'Sweet']).optional(),
  available: z.boolean().optional(),
  prepMinutes: z.number().int().min(1).max(180).optional(),
  description: z.string().min(1).max(500).optional(),
});

const billingSchema = z.object({
  currency: z.string().min(1).max(20),
  gstRate: z.number().min(0).max(0.3),
  defaultTipRate: z.number().min(0).max(0.3),
});

const tablePatchSchema = z.object({
  status: z.enum(['Available', 'Occupied', 'Reserved', 'Check Dropped', 'Rush']),
  meta: z.string().min(1).max(200).optional(),
});

const staffPatchSchema = z.object({
  zone: z.string().min(1).max(60),
  status: z.enum(['On Shift', 'On Break']),
});

const createOrderSchema = z.object({
  serviceMode: z.enum(['Dine-In', 'Pickup', 'Delivery']),
  tipRate: z.number().min(0).max(0.5),
  note: z.string().max(240).optional().default(''),
  items: z
    .array(
      z.object({
        dishId: z.string().regex(SAFE_ID),
        qty: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(20),
});

const updateOrderSchema = z.object({
  kdsStatusLabel: z.string().min(1).max(40).optional(),
  kdsPriority: z.enum(['normal', 'rush', 'new']).optional(),
  started: z.boolean().optional(),
  bumped: z.boolean().optional(),
  paymentStatus: z.enum(['Paid', 'Pending']).optional(),
  paymentMethod: z.string().min(1).max(40).optional(),
});

const createReservationSchema = z.object({
  guestName: z.string().min(1).max(80),
  phone: z.string().min(5).max(30),
  partySize: z.number().int().min(1).max(20),
  date: z.string().min(1).max(40),
  time: z.string().min(1).max(24),
  zone: z.enum(['Courtyard', 'Main Dining', 'Tandoor Counter']),
  note: z.string().max(240).optional().default(''),
});

const updateReservationSchema = z.object({
  seated: z.boolean().optional(),
  assignedTable: z.string().max(16).optional(),
  partySize: z.number().int().min(1).max(20).optional(),
  date: z.string().min(1).max(40).optional(),
  time: z.string().min(1).max(24).optional(),
  zone: z.enum(['Courtyard', 'Main Dining', 'Tandoor Counter']).optional(),
  note: z.string().max(240).optional(),
});

function validParamId(id: string): boolean {
  return SAFE_ID.test(id);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  let postgresReady = false;
  if (isPostgresConfigured()) {
    const result = await ensurePostgresSchemaAndSeed();
    postgresReady = result.ok;
    if (result.ok) {
      console.log('PostgreSQL tables verified and initial data ready.');
    }
  }

  // ---- Health ----
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      runtime: 'node-express',
      postgresConfigured: isPostgresConfigured(),
      postgresReady,
    });
  });

  // ---- Dishes (Public read, Admin write) ----
  app.get('/api/dishes', async (_req, res) => {
    const db = requireDb(res);
    if (!db) return;
    try {
      const rows = await db.select().from(dishes).limit(50);
      res.json(rows);
    } catch (err) {
      console.error('GET /api/dishes error:', err);
      res.status(500).json({ error: 'Failed to load menu.' });
    }
  });

  app.patch('/api/dishes/:id', requireAdmin, async (req, res) => {
    const db = requireDb(res);
    if (!db) return;
    if (!validParamId(req.params.id)) {
      res.status(400).json({ error: 'Invalid dish ID.' });
      return;
    }
    const parsed = dishPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dish update payload.' });
      return;
    }
    try {
      const updated = await db
        .update(dishes)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(dishes.id, req.params.id))
        .returning();
      if (updated.length === 0) {
        res.status(404).json({ error: 'Dish not found.' });
        return;
      }
      res.json(updated[0]);
    } catch (err) {
      console.error('PATCH /api/dishes/:id error:', err);
      res.status(500).json({ error: 'Failed to update dish.' });
    }
  });

  // ---- Billing Settings (Public read, Admin write) ----
  app.get('/api/billing', async (_req, res) => {
    const db = requireDb(res);
    if (!db) return;
    try {
      const rows = await db.select().from(billingSettings).where(eq(billingSettings.id, 'billing')).limit(1);
      if (rows.length === 0) {
        res.json(INITIAL_BILLING_DEFAULTS);
        return;
      }
      res.json({
        currency: rows[0].currency,
        gstRate: Number(rows[0].gstRate),
        defaultTipRate: Number(rows[0].defaultTipRate),
      });
    } catch (err) {
      console.error('GET /api/billing error:', err);
      res.status(500).json({ error: 'Failed to load billing settings.' });
    }
  });

  app.put('/api/billing', requireAdmin, async (req, res) => {
    const db = requireDb(res);
    if (!db) return;
    const parsed = billingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid billing settings payload.' });
      return;
    }
    try {
      await db
        .insert(billingSettings)
        .values({
          id: 'billing',
          currency: parsed.data.currency,
          gstRate: parsed.data.gstRate.toFixed(3),
          defaultTipRate: parsed.data.defaultTipRate.toFixed(3),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: billingSettings.id,
          set: {
            currency: parsed.data.currency,
            gstRate: parsed.data.gstRate.toFixed(3),
            defaultTipRate: parsed.data.defaultTipRate.toFixed(3),
            updatedAt: new Date(),
          },
        });
      res.json(parsed.data);
    } catch (err) {
      console.error('PUT /api/billing error:', err);
      res.status(500).json({ error: 'Failed to save billing settings.' });
    }
  });

  // ---- Tables (Admin only) ----
  app.get('/api/tables', requireAdmin, async (_req, res) => {
    const db = requireDb(res);
    if (!db) return;
    try {
      const rows = await db.select().from(diningTables).limit(50);
      res.json(rows);
    } catch (err) {
      console.error('GET /api/tables error:', err);
      res.status(500).json({ error: 'Failed to load tables.' });
    }
  });

  app.patch('/api/tables/:id', requireAdmin, async (req, res) => {
    const db = requireDb(res);
    if (!db) return;
    if (!validParamId(req.params.id)) {
      res.status(400).json({ error: 'Invalid table ID.' });
      return;
    }
    const parsed = tablePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid table update payload.' });
      return;
    }
    try {
      const updated = await db
        .update(diningTables)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(diningTables.id, req.params.id))
        .returning();
      if (updated.length === 0) {
        res.status(404).json({ error: 'Table not found.' });
        return;
      }
      res.json(updated[0]);
    } catch (err) {
      console.error('PATCH /api/tables/:id error:', err);
      res.status(500).json({ error: 'Failed to update table.' });
    }
  });

  // ---- Staff (Admin only) ----
  app.get('/api/staff', requireAdmin, async (_req, res) => {
    const db = requireDb(res);
    if (!db) return;
    try {
      const rows = await db.select().from(staffMembers).limit(50);
      res.json(rows);
    } catch (err) {
      console.error('GET /api/staff error:', err);
      res.status(500).json({ error: 'Failed to load staff roster.' });
    }
  });

  app.patch('/api/staff/:id', requireAdmin, async (req, res) => {
    const db = requireDb(res);
    if (!db) return;
    if (!validParamId(req.params.id)) {
      res.status(400).json({ error: 'Invalid staff ID.' });
      return;
    }
    const parsed = staffPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid staff update payload.' });
      return;
    }
    try {
      const updated = await db
        .update(staffMembers)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(staffMembers.id, req.params.id))
        .returning();
      if (updated.length === 0) {
        res.status(404).json({ error: 'Staff member not found.' });
        return;
      }
      res.json(updated[0]);
    } catch (err) {
      console.error('PATCH /api/staff/:id error:', err);
      res.status(500).json({ error: 'Failed to update staff assignment.' });
    }
  });

  // ---- Orders (Owner-scoped, Admin sees all; server recalculates totals from DB prices) ----
  app.get('/api/orders', requireAuth, async (req: AuthedRequest, res) => {
    const db = requireDb(res);
    if (!db) return;
    try {
      const orderRows = req.isAdmin
        ? await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(50)
        : await db
            .select()
            .from(orders)
            .where(eq(orders.ownerId, req.authUser!.uid))
            .orderBy(desc(orders.createdAt))
            .limit(50);

      const orderIds = orderRows.map((o) => o.id);
      const itemRows =
        orderIds.length > 0
          ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
          : [];
      const itemsByOrder = new Map<string, typeof itemRows>();
      itemRows.forEach((it) => {
        const list = itemsByOrder.get(it.orderId) ?? [];
        list.push(it);
        itemsByOrder.set(it.orderId, list);
      });

      res.json(
        orderRows.map((o) => ({
          ...o,
          tipRate: Number(o.tipRate),
          items: itemsByOrder.get(o.id) ?? [],
        }))
      );
    } catch (err) {
      console.error('GET /api/orders error:', err);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  app.post('/api/orders', requireAuth, async (req: AuthedRequest, res) => {
    const db = requireDb(res);
    if (!db) return;
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }

    try {
      const requestedIds = Array.from(new Set(parsed.data.items.map((i) => i.dishId)));
      const catalogRows = await db.select().from(dishes).where(inArray(dishes.id, requestedIds));
      const dishMap = new Map(catalogRows.map((d) => [d.id, d]));

      if (dishMap.size !== requestedIds.length) {
        res.status(400).json({ error: 'One or more requested dishes do not exist.' });
        return;
      }

      const billingRows = await db
        .select()
        .from(billingSettings)
        .where(eq(billingSettings.id, 'billing'))
        .limit(1);
      const gstRate = billingRows.length > 0 ? Number(billingRows[0].gstRate) : INITIAL_BILLING_DEFAULTS.gstRate;

      let subtotal = 0;
      let estReadyMin = 12;
      const lineItems = parsed.data.items.map((reqItem, idx) => {
        const dish = dishMap.get(reqItem.dishId)!;
        subtotal += dish.price * reqItem.qty;
        estReadyMin = Math.max(estReadyMin, dish.prepMinutes);
        return {
          id: `item-${Date.now()}-${idx}`,
          dishId: dish.id,
          name: dish.name,
          qty: reqItem.qty,
          price: dish.price,
          station: dish.station,
          ready: false,
          note: idx === 0 && parsed.data.note ? parsed.data.note : null,
        };
      });

      const gst = Math.round(subtotal * gstRate);
      const tip = Math.round(subtotal * parsed.data.tipRate);
      const total = subtotal + gst + tip;
      const orderId = `dd-${crypto.randomUUID()}`;
      const shortNum = Math.floor(1000 + Math.random() * 9000);
      const ticketId = `#DD-${shortNum}`;
      const now = new Date();
      const dateLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const timeLabel = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      const estPlating = new Date(now.getTime() + estReadyMin * 60000).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });
      const estServed = new Date(now.getTime() + (estReadyMin + 2) * 60000).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });

      await db.transaction(async (tx) => {
        await tx.insert(orders).values({
          id: orderId,
          ownerId: req.authUser!.uid,
          ticketId,
          invoiceId: `INV-${shortNum}`,
          dateLabel,
          timeLabel,
          serviceMode: parsed.data.serviceMode,
          locationLabel: parsed.data.serviceMode === 'Dine-In' ? 'Table 12' : 'Counter',
          tableName: parsed.data.serviceMode === 'Dine-In' ? 'Table 12' : parsed.data.serviceMode,
          zone: 'Courtyard',
          zoneOrMeta:
            parsed.data.serviceMode === 'Dine-In'
              ? 'Courtyard · Server: Aarav'
              : `Counter Pickup · ${req.authUser!.name || 'Guest'}`,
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
          tipRate: parsed.data.tipRate.toFixed(3),
          total,
          gstin: '27AABCS1429B1Z5',
          estReadyMin,
          estPlatingTime: `~${estPlating}`,
          estServedTime: `~${estServed}`,
          note: parsed.data.note,
        });
        await tx.insert(orderItems).values(lineItems.map((it) => ({ ...it, orderId })));
      });

      res.status(201).json({ id: orderId, ticketId, subtotal, gst, tip, total, items: lineItems });
    } catch (err) {
      console.error('POST /api/orders error:', err);
      res.status(500).json({ error: 'Failed to create order.' });
    }
  });

  app.patch('/api/orders/:id', requireAuth, async (req: AuthedRequest, res) => {
    const db = requireDb(res);
    if (!db) return;
    if (!validParamId(req.params.id)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const parsed = updateOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order update payload.' });
      return;
    }

    try {
      const existingRows = await db.select().from(orders).where(eq(orders.id, req.params.id)).limit(1);
      if (existingRows.length === 0) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const existing = existingRows[0];
      if (!req.isAdmin) {
        if (existing.ownerId !== req.authUser!.uid) {
          res.status(403).json({ error: 'Forbidden.' });
          return;
        }
        if (existing.paymentStatus === 'Paid' || parsed.data.paymentStatus !== 'Paid') {
          res.status(403).json({ error: 'Only payment completion is allowed on your pending order.' });
          return;
        }
        const [updated] = await db
          .update(orders)
          .set({
            paymentStatus: 'Paid',
            paymentMethod: parsed.data.paymentMethod || 'UPI',
            updatedAt: new Date(),
          })
          .where(eq(orders.id, existing.id))
          .returning();
        res.json(updated);
        return;
      }

      const [updated] = await db
        .update(orders)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(orders.id, existing.id))
        .returning();
      res.json(updated);
    } catch (err) {
      console.error('PATCH /api/orders/:id error:', err);
      res.status(500).json({ error: 'Failed to update order.' });
    }
  });

  app.patch('/api/orders/:id/items/:itemId', requireAdmin, async (req, res) => {
    const db = requireDb(res);
    if (!db) return;
    if (!validParamId(req.params.id) || !validParamId(req.params.itemId)) {
      res.status(400).json({ error: 'Invalid order or item ID.' });
      return;
    }
    const parsed = z.object({ ready: z.boolean() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid item update payload.' });
      return;
    }
    try {
      const updated = await db
        .update(orderItems)
        .set({ ready: parsed.data.ready })
        .where(and(eq(orderItems.id, req.params.itemId), eq(orderItems.orderId, req.params.id)))
        .returning();
      if (updated.length === 0) {
        res.status(404).json({ error: 'Order item not found.' });
        return;
      }
      res.json(updated[0]);
    } catch (err) {
      console.error('PATCH /api/orders/:id/items/:itemId error:', err);
      res.status(500).json({ error: 'Failed to update order item.' });
    }
  });

  // ---- Reservations (PII: owner-scoped, Admin sees all) ----
  app.get('/api/reservations', requireAuth, async (req: AuthedRequest, res) => {
    const db = requireDb(res);
    if (!db) return;
    try {
      const rows = req.isAdmin
        ? await db.select().from(reservations).orderBy(desc(reservations.createdAt)).limit(50)
        : await db
            .select()
            .from(reservations)
            .where(eq(reservations.ownerId, req.authUser!.uid))
            .orderBy(desc(reservations.createdAt))
            .limit(50);
      res.json(rows);
    } catch (err) {
      console.error('GET /api/reservations error:', err);
      res.status(500).json({ error: 'Failed to load reservations.' });
    }
  });

  app.post('/api/reservations', requireAuth, async (req: AuthedRequest, res) => {
    const db = requireDb(res);
    if (!db) return;
    const parsed = createReservationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reservation payload.' });
      return;
    }
    try {
      const id = `res-${crypto.randomUUID()}`;
      const assignedTable =
        parsed.data.zone === 'Courtyard' ? 'T12' : parsed.data.zone === 'Main Dining' ? 'T6' : 'T9';
      const [created] = await db
        .insert(reservations)
        .values({
          id,
          ownerId: req.authUser!.uid,
          guestName: parsed.data.guestName,
          phone: parsed.data.phone,
          partySize: parsed.data.partySize,
          dateLabel: parsed.data.date,
          timeLabel: parsed.data.time,
          zone: parsed.data.zone,
          assignedTable,
          note: parsed.data.note,
          seated: false,
        })
        .returning();
      res.status(201).json(created);
    } catch (err) {
      console.error('POST /api/reservations error:', err);
      res.status(500).json({ error: 'Failed to create reservation.' });
    }
  });

  app.patch('/api/reservations/:id', requireAuth, async (req: AuthedRequest, res) => {
    const db = requireDb(res);
    if (!db) return;
    if (!validParamId(req.params.id)) {
      res.status(400).json({ error: 'Invalid reservation ID.' });
      return;
    }
    const parsed = updateReservationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reservation update payload.' });
      return;
    }
    try {
      const existingRows = await db
        .select()
        .from(reservations)
        .where(eq(reservations.id, req.params.id))
        .limit(1);
      if (existingRows.length === 0) {
        res.status(404).json({ error: 'Reservation not found.' });
        return;
      }
      const existing = existingRows[0];
      if (!req.isAdmin) {
        if (existing.ownerId !== req.authUser!.uid || existing.seated) {
          res.status(403).json({ error: 'Forbidden.' });
          return;
        }
        const [updated] = await db
          .update(reservations)
          .set({
            ...(parsed.data.partySize !== undefined ? { partySize: parsed.data.partySize } : {}),
            ...(parsed.data.date !== undefined ? { dateLabel: parsed.data.date } : {}),
            ...(parsed.data.time !== undefined ? { timeLabel: parsed.data.time } : {}),
            ...(parsed.data.zone !== undefined ? { zone: parsed.data.zone } : {}),
            ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
            updatedAt: new Date(),
          })
          .where(eq(reservations.id, existing.id))
          .returning();
        res.json(updated);
        return;
      }
      const [updated] = await db
        .update(reservations)
        .set({
          ...(parsed.data.seated !== undefined ? { seated: parsed.data.seated } : {}),
          ...(parsed.data.assignedTable !== undefined ? { assignedTable: parsed.data.assignedTable } : {}),
          ...(parsed.data.zone !== undefined ? { zone: parsed.data.zone } : {}),
          ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
          updatedAt: new Date(),
        })
        .where(eq(reservations.id, existing.id))
        .returning();
      res.json(updated);
    } catch (err) {
      console.error('PATCH /api/reservations/:id error:', err);
      res.status(500).json({ error: 'Failed to update reservation.' });
    }
  });

  // ---- One-Time Idempotent Seed (Admin only) ----
  app.post('/api/seed', requireAdmin, async (_req, res) => {
    const db = requireDb(res);
    if (!db) return;
    try {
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
      res.json({ ok: true, seeded: true });
    } catch (err) {
      console.error('POST /api/seed error:', err);
      res.status(500).json({ error: 'Failed to seed PostgreSQL database.' });
    }
  });

  // ---- Frontend Hosting: Vite middleware in dev, static dist/ in prod ----
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.resolve(distDir, 'index.html');
      if (!indexFile.startsWith(distDir + path.sep) || !fs.existsSync(indexFile)) {
        next();
        return;
      }
      res.sendFile(indexFile);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DineDesk Node.js server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

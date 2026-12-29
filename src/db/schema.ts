import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const admins = pgTable('admins', {
  uid: text('uid').primaryKey(),
  displayName: text('display_name').notNull(),
  grantedAt: timestamp('granted_at', { withTimezone: true }).defaultNow().notNull(),
});

export const dishes = pgTable(
  'dishes',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    shortName: text('short_name').notNull(),
    description: text('description').notNull(),
    shortDescription: text('short_description').notNull(),
    category: text('category').notNull(), // 'Tandoor Starters' | 'Curries & Biryani' | 'Mithai'
    price: integer('price').notNull(),
    spice: text('spice').notNull(), // 'Mild' | 'Medium' | 'Hot' | 'Sweet'
    prepMinutes: integer('prep_minutes').notNull(),
    dietLabel: text('diet_label').notNull(),
    dietTags: jsonb('diet_tags').$type<string[]>().notNull().default([]),
    station: text('station').notNull(), // 'Tandoor & Grill' | 'Curry & Handi' | 'Mithai'
    image: text('image').notNull(),
    available: boolean('available').notNull().default(true),
    ordersToday: integer('orders_today').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('dishes_category_idx').on(table.category)]
);

export const diningTables = pgTable('dining_tables', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  zone: text('zone').notNull(), // 'Courtyard' | 'Main Dining' | 'Tandoor Counter'
  seats: integer('seats').notNull(),
  status: text('status').notNull(), // 'Available' | 'Occupied' | 'Reserved' | 'Check Dropped' | 'Rush'
  ticketId: text('ticket_id'),
  serverName: text('server_name'),
  elapsed: text('elapsed'),
  amount: integer('amount'),
  meta: text('meta').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    ticketId: text('ticket_id').notNull().unique(),
    invoiceId: text('invoice_id').notNull(),
    dateLabel: text('date_label').notNull(),
    timeLabel: text('time_label').notNull(),
    serviceMode: text('service_mode').notNull(), // 'Dine-In' | 'Pickup' | 'Delivery'
    locationLabel: text('location_label').notNull(),
    tableName: text('table_name').notNull(),
    zone: text('zone').notNull(),
    zoneOrMeta: text('zone_or_meta').notNull(),
    serverName: text('server_name'),
    elapsed: text('elapsed').notNull().default('00:15'),
    kdsPriority: text('kds_priority').notNull().default('new'), // 'normal' | 'rush' | 'new'
    kdsStatusLabel: text('kds_status_label').notNull().default('Just fired'),
    started: boolean('started').notNull().default(false),
    bumped: boolean('bumped').notNull().default(false),
    paymentMethod: text('payment_method').notNull().default('Pending'),
    paymentStatus: text('payment_status').notNull().default('Pending'), // 'Paid' | 'Pending'
    subtotal: integer('subtotal').notNull(),
    gst: integer('gst').notNull(),
    tip: integer('tip').notNull(),
    tipRate: numeric('tip_rate', { precision: 4, scale: 3 }).notNull().default('0.100'),
    total: integer('total').notNull(),
    gstin: text('gstin').notNull(),
    estReadyMin: integer('est_ready_min').notNull(),
    estPlatingTime: text('est_plating_time').notNull(),
    estServedTime: text('est_served_time').notNull(),
    note: text('note').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('orders_owner_idx').on(table.ownerId),
    index('orders_created_idx').on(table.createdAt),
  ]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    dishId: text('dish_id')
      .notNull()
      .references(() => dishes.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    qty: integer('qty').notNull(),
    price: integer('price').notNull(),
    station: text('station').notNull(),
    ready: boolean('ready').notNull().default(false),
    note: text('note'),
  },
  (table) => [index('order_items_order_idx').on(table.orderId)]
);

export const reservations = pgTable(
  'reservations',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    guestName: text('guest_name').notNull(),
    phone: text('phone').notNull(),
    partySize: integer('party_size').notNull(),
    dateLabel: text('date_label').notNull(),
    timeLabel: text('time_label').notNull(),
    zone: text('zone').notNull(),
    assignedTable: text('assigned_table').notNull().default(''),
    note: text('note').notNull().default(''),
    seated: boolean('seated').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('reservations_owner_idx').on(table.ownerId)]
);

export const staffMembers = pgTable('staff_members', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  initials: text('initials').notNull(),
  role: text('role').notNull(),
  department: text('department').notNull(), // 'Dining Room' | 'Kitchen'
  zone: text('zone').notNull(),
  tablesLabel: text('tables_label'),
  shift: text('shift').notNull(),
  status: text('status').notNull(), // 'On Shift' | 'On Break'
  avatarTone: text('avatar_tone').notNull(), // 'primary' | 'container' | 'surface'
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const billingSettings = pgTable('billing_settings', {
  id: text('id').primaryKey(), // 'billing'
  currency: text('currency').notNull().default('INR (₹)'),
  gstRate: numeric('gst_rate', { precision: 4, scale: 3 }).notNull().default('0.050'),
  defaultTipRate: numeric('default_tip_rate', { precision: 4, scale: 3 }).notNull().default('0.100'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

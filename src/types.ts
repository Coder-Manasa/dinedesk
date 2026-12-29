export type RouteId =
  | 'menu'
  | 'reservations'
  | 'status'
  | 'split-check'
  | 'history'
  | 'kitchen'
  | 'floor'
  | 'admin-menu'
  | 'analytics'
  | 'staff';

export type MenuCategory = 'Tandoor Starters' | 'Curries & Biryani' | 'Mithai';
export type DietaryFilter = 'all' | 'vegetarian' | 'gluten-free' | 'chefs-pick';
export type SpiceLevel = 'Mild' | 'Medium' | 'Hot' | 'Sweet';
export type KitchenStation = 'Tandoor & Grill' | 'Curry & Handi' | 'Mithai';
export type ServiceMode = 'Dine-In' | 'Pickup' | 'Delivery';

export interface Dish {
  id: string;
  name: string;
  shortName: string;
  description: string;
  shortDescription: string;
  category: MenuCategory;
  price: number;
  spice: SpiceLevel;
  prepMinutes: number;
  dietLabel: string;
  dietTags: Exclude<DietaryFilter, 'all'>[];
  station: KitchenStation;
  image: string;
  available: boolean;
  ordersToday: number;
}

export interface KdsTicketItem {
  id: string;
  dishId: string;
  name: string;
  qty: number;
  station: KitchenStation;
  ready: boolean;
  note?: string;
}

export interface KdsTicket {
  id: string;
  tableLabel: string;
  serviceMode: ServiceMode;
  zoneOrMeta: string;
  serverName?: string;
  elapsed: string;
  priority: 'normal' | 'rush' | 'new';
  statusLabel: string;
  items: KdsTicketItem[];
  bumped: boolean;
  started: boolean;
}

export type TableStatus = 'Available' | 'Occupied' | 'Reserved' | 'Check Dropped' | 'Rush';
export type SeatingZone = 'Courtyard' | 'Main Dining' | 'Tandoor Counter';

export interface DiningTable {
  id: string;
  name: string;
  zone: SeatingZone;
  seats: number;
  status: TableStatus;
  ticketId?: string;
  server?: string;
  elapsed?: string;
  amount?: number;
  meta: string;
}

export interface Reservation {
  id: string;
  guestName: string;
  phone: string;
  partySize: number;
  date: string;
  time: string;
  zone: SeatingZone;
  assignedTable?: string;
  note?: string;
  seated: boolean;
}

export interface OrderHistoryItem {
  dishId: string;
  name: string;
  qty: number;
  price: number;
}

export interface OrderRecord {
  id: string;
  invoiceId: string;
  dateLabel: string;
  timeLabel: string;
  serviceMode: ServiceMode;
  locationLabel: string;
  paymentMethod: string;
  paymentStatus: 'Paid' | 'Pending';
  subtotal: number;
  gst: number;
  tip: number;
  total: number;
  items: OrderHistoryItem[];
  gstin: string;
}

export interface StaffMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  department: 'Dining Room' | 'Kitchen';
  zone: string;
  tablesLabel?: string;
  shift: string;
  status: 'On Shift' | 'On Break';
  avatarTone: 'primary' | 'container' | 'surface';
}

export interface BillingDefaults {
  currency: string;
  gstRate: number;
  defaultTipRate: number;
}

export interface ActiveOrderState {
  ticketId: string;
  tableName: string;
  zone: SeatingZone;
  serverName: string;
  serviceMode: ServiceMode;
  placedAt: string;
  estReadyMin: number;
  estPlatingTime: string;
  estServedTime: string;
  paymentMethod: string;
  paid: boolean;
  items: { dishId: string; name: string; qty: number; price: number; station: KitchenStation }[];
  tipRate: number;
  note: string;
}

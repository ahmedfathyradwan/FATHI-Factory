export type DisplayStatus = 'UNAVAILABLE' | 'PRINTING' | 'READY' | 'DONE' | 'CANCELLED';
export type OrderStatus = 'OPEN' | 'DONE' | 'CANCELLED';
export type MovementType = 'RECEIVE' | 'CONSUME' | 'ADJUST';

export interface Company {
  id: number;
  name: string;
}

export interface CanSize {
  id: number;
  label: string;
  sortValue: number;
}

export interface CanTypeRow {
  id: number;
  companyId: number;
  name: string;
  sizeId: number;
  stockCans: number;
  company: Company;
  size: CanSize;
  lastSheets: number | null;
  lastCansPerSheet: number | null;
}

export interface FindCanTypeResult {
  canType: CanTypeRow | null;
  stockCans: number;
  lastCansPerSheet: number | null;
}

export interface ReceiveResult {
  canType: CanTypeRow;
  movement: StockMovement;
  before: number;
  after: number;
}

export interface OrderView {
  id: number;
  canTypeId: number;
  companyId: number;
  company: string;
  name: string;
  sizeId: number;
  sizeLabel: string;
  sizeSortValue: number;
  quantityCans: number;
  stockCans: number;
  shortfallCans: number;
  suggestedSheets: number | null;
  orderDate: string;
  daysSince: number;
  status: OrderStatus;
  displayStatus: DisplayStatus;
  inPrinting: boolean;
  needsAlert: boolean;
}

export interface CreateOrderResult {
  merged: boolean;
  order: {
    id: number;
    canTypeId: number;
    quantityCans: number;
    orderDate: string;
    status: OrderStatus;
    inPrinting: boolean;
  };
}

export interface StockMovement {
  id: number;
  canTypeId: number;
  type: MovementType;
  sheets: number | null;
  cansPerSheet: number | null;
  cans: number;
  orderId: number | null;
  createdAt: string;
  canType?: {
    name: string;
    company: Company;
    size: CanSize;
  };
}

export interface ShortfallRow {
  orderId: number;
  canTypeId: number;
  company: string;
  name: string;
  sizeLabel: string;
  sizeSortValue: number;
  requiredCans: number;
  availableCans: number;
  shortfallCans: number;
  suggestedSheets: number | null;
  displayStatus: DisplayStatus;
  daysSince: number;
  needsAlert: boolean;
}

export interface DashboardData {
  counts: Record<DisplayStatus, number>;
  totalOrders: number;
  openOrders: number;
  totalStockCans: number;
  shortfalls: ShortfallRow[];
}

export interface Settings {
  alertDays: number;
}

export interface CurrentUser {
  id: number;
  username: string;
  authDisabled?: boolean;
}

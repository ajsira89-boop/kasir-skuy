export type UserRole = "OWNER" | "KASIR";

export interface UserSession {
  id: string;
  username: string;
  name: string;
  initials: string;
  role: UserRole;
  shiftStart: string;
}

export type ProductCategory = "Frame" | "Lensa" | "Softlens" | "Aksesori";

export type NavigationHref =
  | "/dashboard"
  | "/kasir"
  | "/produk"
  | "/riwayat"
  | "/laporan"
  | "/pengaturan";

export interface NavigationConfigItem {
  href: NavigationHref;
  label: string;
  visible: boolean;
}

export interface ProductDTO {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  imageUrl: string;
  defaultVariant: string;
  isActive: boolean;
}

export interface StoreSettingsDTO {
  id: string;
  storeName: string;
  branchName: string;
  address: string;
  phone: string;
  email: string;
  receiptMessage: string;
  currency: string;
  taxRate: number;
  autoPrintReceipt: boolean;
  showProductStock: boolean;
  soundNotification: boolean;
  brandLogoUrl: string;
  primaryColor: string;
  navigationConfig: NavigationConfigItem[];
  dashboardTitle: string;
  dashboardDescription: string;
  productPageTitle: string;
  productPageDescription: string;
  productGridColumns: number;
  updatedAt: string;
}

export type OrderType = "DINE_IN" | "TAKE_AWAY";

export type PaymentMethodType =
  | "QRIS"
  | "TUNAI"
  | "MIDTRANS_SNAP"
  | "VIRTUAL_ACCOUNT"
  | "EWALLET";

export type PaymentStatusType =
  | "PENDING"
  | "SETTLEMENT"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED";

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  variant: string;
  unitPrice: number;
  quantity: number;
  stock: number;
  imageUrl: string;
}

export interface TransactionItemDTO {
  id: string;
  productId: string;
  productName: string;
  variant: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface PaymentLogDTO {
  id: string;
  provider: string;
  event: string;
  externalStatus: string | null;
  rawPayload: string;
  createdAt: string;
}

export interface TransactionDTO {
  id: string;
  invoiceNumber: string;
  midtransOrderId: string | null;
  customerName: string;
  orderType: OrderType;
  note: string | null;
  subtotal: number;
  discount: number;
  taxAmount: number;
  total: number;
  paymentMethod: PaymentMethodType;
  paymentChannel: string | null;
  paymentStatus: PaymentStatusType;
  cashReceived: number | null;
  changeAmount: number | null;
  snapToken: string | null;
  snapRedirectUrl: string | null;
  qrisString: string | null;
  qrisUrl: string | null;
  vaNumber: string | null;
  vaBank: string | null;
  paidAt: string | null;
  createdAt: string;
  cashierName?: string | null;
  items: TransactionItemDTO[];
  paymentLogs?: PaymentLogDTO[];
}

export interface SalesChartPoint {
  label: string;
  amount: number;
  isPeak?: boolean;
}

export interface TopProductMetric {
  productId: string;
  name: string;
  category: string;
  price: number;
  imageUrl: string;
  quantitySold: number;
}

export interface DashboardSummary {
  todaySales: number;
  todayTransactionsCount: number;
  todayItemsSold: number;
  totalCatalogProducts: number;
  hourlySales: SalesChartPoint[];
  peakHourLabel: string;
  peakHourAmount: number;
  topProducts: TopProductMetric[];
  recentTransactions: Pick<
    TransactionDTO,
    "id" | "invoiceNumber" | "createdAt" | "total" | "paymentMethod" | "paymentStatus"
  >[];
}

export interface ReportSummary {
  period: "today" | "7d" | "month";
  totalSales: number;
  totalTransactions: number;
  totalItemsSold: number;
  averageTransaction: number;
  subtotalSum: number;
  discountSum: number;
  taxSum: number;
  chartTitle: string;
  chartSubtitle: string;
  chartPoints: SalesChartPoint[];
  peakLabel: string;
  peakAmount: number;
  paymentBreakdown: {
    method: string;
    label: string;
    count: number;
    amount: number;
    percentage: number;
  }[];
  topProducts: TopProductMetric[];
  otherProductsSold: number;
}

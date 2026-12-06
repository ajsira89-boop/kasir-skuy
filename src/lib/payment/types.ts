export type MidtransPaymentType =
  | "MIDTRANS_SNAP"
  | "QRIS"
  | "VIRTUAL_ACCOUNT"
  | "EWALLET";

export interface MidtransChargeItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface CreateMidtransPaymentInput {
  orderId: string;
  invoiceNumber: string;
  grossAmount: number;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  paymentMethod: MidtransPaymentType;
  vaBank?: "bca" | "bni" | "bri" | "mandiri" | "permata";
  ewalletType?: "gopay" | "shopeepay";
  items: MidtransChargeItem[];
}

export interface CreateMidtransPaymentResult {
  mode: "LIVE_SANDBOX" | "LOCAL_SIMULATOR";
  orderId: string;
  snapToken?: string;
  snapRedirectUrl?: string;
  qrisString?: string;
  qrisUrl?: string;
  vaNumber?: string;
  vaBank?: string;
  paymentChannel: string;
  rawResponse: Record<string, unknown>;
}

export interface MidtransNotificationPayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key?: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  settlement_time?: string;
}

export type InternalPaymentStatus =
  | "PENDING"
  | "SETTLEMENT"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED";

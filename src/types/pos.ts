export type PosTab = "billing" | "products" | "sales" | "settings";

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  created_at?: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  image_url?: string | null;
  is_available: boolean;
  created_at?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type PaymentMethod = "Cash" | "UPI" | "Card";

export interface Order {
  id: string;
  order_number: string;
  customer_phone?: string | null;
  subtotal: number;
  discount: number;
  gst_rate?: number;
  gst_amount?: number;
  total: number;
  payment_method: PaymentMethod;
  status: string;
  created_at: string;
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface ShopSettings {
  id: number;
  shop_name: string;
  tagline: string;
  show_tagline?: boolean;
  phone: string;
  address: string;
  receipt_footer: string;
  printer_width: "58mm" | "80mm";
  gst_enabled?: boolean;
  gst_rate?: number;
  gst_number?: string;
  pos_password?: string;
}

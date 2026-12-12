import type { Order, ShopSettings } from "@/types/pos";

// Common BLE Thermal Printer Service UUIDs (58mm / 80mm ESC/POS)
const PRINTER_SERVICE_UUIDS = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
];

interface BluetoothDeviceLike {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<BluetoothGATTServerLike>;
    disconnect: () => void;
  };
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

interface BluetoothGATTServerLike {
  connected: boolean;
  getPrimaryServices: () => Promise<BluetoothGATTServiceLike[]>;
}

interface BluetoothGATTServiceLike {
  getCharacteristics: () => Promise<BluetoothGATTCharacteristicLike[]>;
}

interface BluetoothGATTCharacteristicLike {
  properties: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue: (value: BufferSource) => Promise<void>;
}

let activeDevice: BluetoothDeviceLike | null = null;
let activeCharacteristic: BluetoothGATTCharacteristicLike | null = null;
let disconnectListener: (() => void) | null = null;

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

export async function connectBluetoothPrinter(
  onDisconnected?: () => void
): Promise<{ deviceName: string; error?: string }> {
  if (!isWebBluetoothSupported()) {
    return {
      deviceName: "",
      error: "Web Bluetooth is not supported in this browser. Use Chrome or Edge on HTTPS / localhost.",
    };
  }

  try {
    const navBluetooth = (navigator as unknown as {
      bluetooth: {
        requestDevice: (opts: unknown) => Promise<BluetoothDeviceLike>;
      };
    }).bluetooth;

    const device = await navBluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: PRINTER_SERVICE_UUIDS,
    });

    if (!device.gatt) {
      return { deviceName: "", error: "Selected Bluetooth device has no GATT server." };
    }

    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();

    let writableChar: BluetoothGATTCharacteristicLike | null = null;
    for (const service of services) {
      const chars = await service.getCharacteristics();
      for (const c of chars) {
        if (c.properties.writeWithoutResponse || c.properties.write) {
          writableChar = c;
          break;
        }
      }
      if (writableChar) break;
    }

    if (!writableChar) {
      device.gatt.disconnect();
      return {
        deviceName: "",
        error: "Connected, but no printable ESC/POS characteristic was found on this device.",
      };
    }

    // Clean up previous listener if reconnecting
    if (activeDevice && disconnectListener) {
      activeDevice.removeEventListener("gattserverdisconnected", disconnectListener);
    }

    activeDevice = device;
    activeCharacteristic = writableChar;

    disconnectListener = () => {
      activeDevice = null;
      activeCharacteristic = null;
      onDisconnected?.();
    };
    device.addEventListener("gattserverdisconnected", disconnectListener);

    return { deviceName: device.name || "Bluetooth Printer" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Bluetooth connection cancelled.";
    return { deviceName: "", error: message };
  }
}

export function disconnectBluetoothPrinter(): void {
  if (activeDevice) {
    if (disconnectListener) {
      activeDevice.removeEventListener("gattserverdisconnected", disconnectListener);
      disconnectListener = null;
    }
    if (activeDevice.gatt?.connected) {
      activeDevice.gatt.disconnect();
    }
  }
  activeDevice = null;
  activeCharacteristic = null;
}

async function writeEscPosBytes(data: Uint8Array): Promise<{ error?: string }> {
  if (!activeCharacteristic || !activeDevice?.gatt?.connected) {
    return { error: "Printer is not connected." };
  }

  // Send in small 20-byte chunks for maximum BLE thermal printer compatibility
  const CHUNK_SIZE = 20;
  try {
    for (let i = 0; i < data.length; i += CHUNK_SIZE) {
      const slice = data.slice(i, i + CHUNK_SIZE);
      if (activeCharacteristic.writeValueWithoutResponse) {
        await activeCharacteristic.writeValueWithoutResponse(slice);
      } else {
        await activeCharacteristic.writeValue(slice);
      }
      await new Promise((r) => setTimeout(r, 12));
    }
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to write to printer." };
  }
}

function formatLine(left: string, right: string, width: number): string {
  const maxLeft = Math.max(1, width - right.length - 1);
  const clippedLeft = left.length > maxLeft ? left.slice(0, maxLeft) : left;
  const spaces = Math.max(1, width - clippedLeft.length - right.length);
  return `${clippedLeft}${" ".repeat(spaces)}${right}`;
}

function encodeReceiptText(lines: string[], logoBytes?: Uint8Array | null): Uint8Array {
  const encoder = new TextEncoder();
  const init = new Uint8Array([0x1b, 0x40]); // ESC @ (Initialize)
  const textBytes = encoder.encode(lines.join("\n") + "\n\n\n");
  const cut = new Uint8Array([0x1d, 0x56, 0x41, 0x03]); // GS V A 3 (Partial cut if supported)
  const logoLen = logoBytes ? logoBytes.length : 0;
  const combined = new Uint8Array(init.length + logoLen + textBytes.length + cut.length);
  let offset = 0;
  combined.set(init, offset);
  offset += init.length;
  if (logoBytes && logoBytes.length > 0) {
    combined.set(logoBytes, offset);
    offset += logoBytes.length;
  }
  combined.set(textBytes, offset);
  offset += textBytes.length;
  combined.set(cut, offset);
  return combined;
}

async function loadLogoRasterBytes(printerWidth: "58mm" | "80mm" = "58mm"): Promise<Uint8Array | null> {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Logo load failed"));
      el.src = "/logo.png";
    });

    const targetWidth = printerWidth === "80mm" ? 384 : 256;
    const widthBytes = targetWidth / 8;
    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const targetHeight = Math.max(24, Math.min(120, Math.round(targetWidth * aspect)));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const { data } = ctx.getImageData(0, 0, targetWidth, targetHeight);
    const raster = new Uint8Array(widthBytes * targetHeight);

    for (let y = 0; y < targetHeight; y++) {
      for (let xByte = 0; xByte < widthBytes; xByte++) {
        let byteVal = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = xByte * 8 + bit;
          const idx = (y * targetWidth + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const a = data[idx + 3];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (a > 128 && lum < 160) {
            byteVal |= 1 << (7 - bit);
          }
        }
        raster[y * widthBytes + xByte] = byteVal;
      }
    }

    // Center align + GS v 0 m xL xH yL yH + raster + left align + newline
    const alignCenter = new Uint8Array([0x1b, 0x61, 0x01]);
    const header = new Uint8Array([
      0x1d,
      0x76,
      0x30,
      0x00,
      widthBytes & 0xff,
      (widthBytes >> 8) & 0xff,
      targetHeight & 0xff,
      (targetHeight >> 8) & 0xff,
    ]);
    const alignLeft = new Uint8Array([0x1b, 0x61, 0x00, 0x0a]);

    const out = new Uint8Array(alignCenter.length + header.length + raster.length + alignLeft.length);
    let pos = 0;
    out.set(alignCenter, pos);
    pos += alignCenter.length;
    out.set(header, pos);
    pos += header.length;
    out.set(raster, pos);
    pos += raster.length;
    out.set(alignLeft, pos);
    return out;
  } catch {
    return null;
  }
}

function centerText(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  const pad = Math.floor((width - text.length) / 2);
  return `${" ".repeat(pad)}${text}`;
}

function formatRs(amount: number): string {
  const val = Number.isFinite(amount) ? amount : 0;
  return `Rs.${val.toFixed(val % 1 === 0 ? 0 : 2)}`;
}

export async function printEscPosOrder(
  order: Order,
  settings?: Partial<ShopSettings>
): Promise<{ error?: string }> {
  const width = settings?.printer_width === "80mm" ? 48 : 32;
  const divider = "-".repeat(width);
  const shopName = settings?.shop_name || "ADSS Signature Food Studio";
  const tagline = settings?.tagline || "Fresh Juices & Food Studio";
  const footer = settings?.receipt_footer || "Thank you! Visit Again!";

  const logoBytes = await loadLogoRasterBytes(settings?.printer_width);
  const lines: string[] = [];
  if (!logoBytes) {
    lines.push(centerText(shopName, width));
  }
  if (settings?.show_tagline && tagline) {
    lines.push(centerText(tagline, width));
  }

  if (settings?.phone) lines.push(centerText(`Ph: ${settings.phone}`, width));
  if (settings?.address) lines.push(centerText(settings.address, width));
  if ((order.gst_amount ?? 0) > 0 && settings?.gst_number) {
    lines.push(centerText(`GSTIN: ${settings.gst_number}`, width));
  }

  lines.push(divider);
  lines.push(`Bill: ${order.order_number}`);
  lines.push(`Date: ${new Date(order.created_at).toLocaleString()}`);
  if (order.customer_phone) {
    lines.push(`Customer: ${order.customer_phone}`);
  }
  lines.push(divider);

  for (const item of order.items ?? []) {
    lines.push(formatLine(`${item.product_name} x${item.quantity}`, formatRs(item.line_total), width));
  }

  lines.push(divider);
  lines.push(formatLine("Subtotal", formatRs(order.subtotal), width));
  if (order.discount > 0) {
    lines.push(formatLine("Discount", `-${formatRs(order.discount)}`, width));
  }
  if ((order.gst_amount ?? 0) > 0) {
    lines.push(formatLine(`GST (${order.gst_rate ?? 0}%)`, formatRs(order.gst_amount ?? 0), width));
  }
  lines.push(formatLine(`TOTAL (${order.payment_method})`, formatRs(order.total), width));
  lines.push(divider);
  lines.push(centerText(footer, width));

  return writeEscPosBytes(encodeReceiptText(lines, logoBytes));
}

export async function printTestSlip(settings?: Partial<ShopSettings>): Promise<{ error?: string }> {
  const width = settings?.printer_width === "80mm" ? 48 : 32;
  const divider = "-".repeat(width);
  const shopName = settings?.shop_name || "ADSS Signature Food Studio";

  const lines = [
    centerText(shopName, width),
    centerText("BLUETOOTH TEST PRINT", width),
    divider,
    centerText(`Paper Width: ${settings?.printer_width || "58mm"}`, width),
    centerText("Printer Connected OK!", width),
    divider,
    centerText(new Date().toLocaleString(), width),
  ];

  const logoBytes = await loadLogoRasterBytes(settings?.printer_width);
  return writeEscPosBytes(encodeReceiptText(lines, logoBytes));
}

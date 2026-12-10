import { formatINR } from "@/lib/pos-data";
import type { Order, ShopSettings } from "@/types/pos";

export function printBrowserReceipt(order: Order, settings?: Partial<ShopSettings>): void {
  const win = window.open("", "_blank", "width=360,height=640");
  if (!win) return;

  const shopName = settings?.shop_name || "ADSS Signature Food Studio";
  const tagline = settings?.tagline || "Fresh Juices & Food Studio";
  const footer = settings?.receipt_footer || "Thank you! Visit Again!";
  const widthMm = settings?.printer_width === "80mm" ? "72mm" : "50mm";
  const logoUrl = `${window.location.origin}/logo.png`;

  const rows = (order.items ?? [])
    .map(
      (it) => `
      <tr>
        <td style="padding:3px 0;">${it.product_name} x${it.quantity}</td>
        <td style="text-align:right;padding:3px 0;">${formatINR(it.line_total)}</td>
      </tr>`
    )
    .join("");

  win.document.write(`
    <html>
      <head>
        <title>Receipt ${order.order_number}</title>
        <style>
          @page { size: ${settings?.printer_width || "58mm"} auto; margin: 4mm; }
          body { font-family: monospace; font-size: 12px; width: ${widthMm}; margin: 0 auto; color: #000; }
          .center { text-align: center; }
          .logo { max-width: 42mm; max-height: 18mm; object-fit: contain; margin: 0 auto 4px; display: block; }
          .line { border-top: 1px dashed #000; margin: 6px 0; }
          table { width: 100%; border-collapse: collapse; }
        </style>
      </head>
      <body>
        <div class="center">
          <img src="${logoUrl}" alt="${shopName}" class="logo" />
          ${settings?.show_tagline && tagline ? `<span>${tagline}</span><br/>` : ""}
          ${settings?.phone ? `<span>Ph: ${settings.phone}</span><br/>` : ""}
          ${settings?.address ? `<span>${settings.address}</span><br/>` : ""}
          ${(order.gst_amount ?? 0) > 0 && settings?.gst_number ? `<span>GSTIN: ${settings.gst_number}</span><br/>` : ""}
          <span>${new Date(order.created_at).toLocaleString()}</span><br/>
          <span>Bill: ${order.order_number}</span>
        </div>
        <div class="line"></div>
        <table>${rows}</table>
        <div class="line"></div>
        <table>
          <tr><td>Subtotal</td><td style="text-align:right;">${formatINR(order.subtotal)}</td></tr>
          ${
            order.discount > 0
              ? `<tr><td>Discount</td><td style="text-align:right;">-${formatINR(order.discount)}</td></tr>`
              : ""
          }
          ${
            (order.gst_amount ?? 0) > 0
              ? `<tr><td>GST (${order.gst_rate ?? 0}%)</td><td style="text-align:right;">${formatINR(order.gst_amount ?? 0)}</td></tr>`
              : ""
          }
          <tr><td><strong>TOTAL (${order.payment_method})</strong></td><td style="text-align:right;"><strong>${formatINR(order.total)}</strong></td></tr>
        </table>
        <div class="line"></div>
        <div class="center">${footer}</div>
        <script>
          function triggerPrint() {
            window.print();
            window.close();
          }
          window.onload = function() {
            var img = document.querySelector('img');
            if (!img || img.complete) {
              triggerPrint();
            } else {
              img.onload = triggerPrint;
              img.onerror = triggerPrint;
              setTimeout(triggerPrint, 800);
            }
          };
        </script>
      </body>
    </html>
  `);
  win.document.close();
}

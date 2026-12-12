import { formatINR } from "@/lib/pos-data";
import type { Order, ShopSettings } from "@/types/pos";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildReceiptHtml(order: Order, settings?: Partial<ShopSettings>, closeAfterPrint = true): string {
  const shopName = escapeHtml(settings?.shop_name || "ADSS Signature Food Studio");
  const tagline = escapeHtml(settings?.tagline || "Fresh Juices & Food Studio");
  const footer = escapeHtml(settings?.receipt_footer || "Thank you! Visit Again!");
  const widthMm = settings?.printer_width === "80mm" ? "72mm" : "50mm";
  const logoUrl = `${window.location.origin}/logo.png`;

  const rows = (order.items ?? [])
    .map(
      (it) => `
      <tr>
        <td style="padding:3px 0;">${escapeHtml(it.product_name)} x${it.quantity}</td>
        <td style="text-align:right;padding:3px 0;white-space:nowrap;">${formatINR(it.line_total)}</td>
      </tr>`
    )
    .join("");

  const gstAmount = Number(order.gst_amount ?? 0);
  const gstRate = Number(order.gst_rate ?? 0);
  const discount = Number(order.discount ?? 0);

  return `
    <html>
      <head>
        <title>Receipt ${escapeHtml(order.order_number)}</title>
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
          ${settings?.phone ? `<span>Ph: ${escapeHtml(settings.phone)}</span><br/>` : ""}
          ${settings?.address ? `<span>${escapeHtml(settings.address)}</span><br/>` : ""}
          ${gstAmount > 0 && settings?.gst_number ? `<span>GSTIN: ${escapeHtml(settings.gst_number)}</span><br/>` : ""}
          <span>${escapeHtml(new Date(order.created_at).toLocaleString())}</span><br/>
          <span>Bill: ${escapeHtml(order.order_number)}</span>
          ${order.customer_phone ? `<br/><span>Customer: ${escapeHtml(order.customer_phone)}</span>` : ""}
        </div>
        <div class="line"></div>
        <table>${rows}</table>
        <div class="line"></div>
        <table>
          <tr><td>Subtotal</td><td style="text-align:right;">${formatINR(order.subtotal)}</td></tr>
          ${
            discount > 0
              ? `<tr><td>Discount</td><td style="text-align:right;">-${formatINR(discount)}</td></tr>`
              : ""
          }
          ${
            gstAmount > 0
              ? `<tr><td>GST (${gstRate}%)</td><td style="text-align:right;">${formatINR(gstAmount)}</td></tr>`
              : ""
          }
          <tr><td><strong>TOTAL (${escapeHtml(order.payment_method)})</strong></td><td style="text-align:right;"><strong>${formatINR(order.total)}</strong></td></tr>
        </table>
        <div class="line"></div>
        <div class="center">${footer}</div>
        <script>
          (function() {
            var printed = false;
            function triggerPrint() {
              if (printed) return;
              printed = true;
              window.print();
              ${closeAfterPrint ? "setTimeout(function(){ window.close(); }, 300);" : ""}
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
          })();
        </script>
      </body>
    </html>
  `;
}

export function printBrowserReceipt(order: Order, settings?: Partial<ShopSettings>): void {
  const win = window.open("", "_blank", "width=360,height=640");
  if (win) {
    win.document.write(buildReceiptHtml(order, settings, true));
    win.document.close();
    return;
  }

  // Fallback to hidden iframe if popup blocker blocked window.open()
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(buildReceiptHtml(order, settings, false));
    doc.close();
    setTimeout(() => {
      iframe.remove();
    }, 5000);
  } else {
    iframe.remove();
  }
}

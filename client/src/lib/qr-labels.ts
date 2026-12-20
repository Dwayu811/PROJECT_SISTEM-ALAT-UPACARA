// Label QR barang untuk ditempel. Isi QR = kode QR permanen barang (TAU-XXXXXXXX)
// yang tersimpan di database dan tidak pernah berubah, jadi label tetap berlaku
// walaupun nama, harga, atau SKU barang berubah.
import QRCode from 'qrcode'
import { escapeHtml, printHtml } from '@/lib/print'

export type QrLabelProduct = { name: string; sku: string; price: number; qrCode: string | null; unit?: string | null }

const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)

// Dibuat sinkron supaya jendela cetak terbuka langsung saat tombol diklik
// (jendela yang dibuka setelah proses async bisa diblokir sebagai pop-up).
export function qrSvg(text: string, margin = 2) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const size = modules.size
  let path = ''
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules.get(y, x)) path += `M${x + margin} ${y + margin}h1v1h-1z`
    }
  }
  const full = size + margin * 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges"><rect width="${full}" height="${full}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
}

// Mengembalikan false jika pop-up diblokir browser.
export function printQrLabels(products: readonly QrLabelProduct[]) {
  const svgs = products.map((p) => qrSvg(p.qrCode ?? p.sku))
  const labels = products.map((p, i) => `
    <div class="label">
      <div class="qr">${svgs[i]}</div>
      <p class="name">${escapeHtml(p.name)}</p>
      <p class="code">${escapeHtml(p.qrCode ?? p.sku)}</p>
      <p class="sku">SKU ${escapeHtml(p.sku)}</p>
      <p class="price">${rupiah(p.price)}${p.unit ? ` / ${escapeHtml(p.unit)}` : ''}</p>
    </div>`).join('')
  const title = products.length === 1 ? `QR ${escapeHtml(products[0]!.sku)}` : `Label QR (${products.length} barang)`
  return printHtml(`<!doctype html><html lang="id"><meta charset="utf-8"><title>${title}</title><style>
    @page{size:A4;margin:10mm}
    body{font-family:Arial,sans-serif;margin:0;color:#111}
    .sheet{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}
    .label{border:1px dashed #888;padding:3mm;text-align:center;break-inside:avoid}
    .qr svg{width:32mm;height:32mm}
    p{margin:1mm 0}
    .name{font-size:10pt;font-weight:bold;line-height:1.2}
    .code{font-family:monospace;font-size:10pt;letter-spacing:.5px}
    .sku{font-size:8pt;color:#555}
    .price{font-size:9pt}
  </style><div class="sheet">${labels}</div></html>`, 'width=820,height=900')
}

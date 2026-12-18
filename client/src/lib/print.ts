// Buka jendela baru berisi HTML lalu tampilkan dialog cetak.
// Dialog dipicu dari halaman utama, bukan lewat <script> di dalam HTML,
// karena Content-Security-Policy memblokir skrip inline.
// Mengembalikan false jika pop-up diblokir browser.
export function printHtml(html: string, features = 'width=640,height=720') {
  const printWindow = window.open('', '_blank', features)
  if (!printWindow) return false
  printWindow.document.write(html)
  printWindow.document.close()
  printWindow.focus()
  // Beri waktu browser menyusun tata letak sebelum dialog cetak muncul.
  setTimeout(() => printWindow.print(), 250)
  return true
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char)
}

// Pencarian barang yang memaafkan: tidak peduli huruf besar/kecil, tanda baca,
// urutan kata, atau tanda hubung di kode ("wd012" = "WD-012"). Setiap kata
// yang diketik harus cocok di nama, kode, kategori, atau satuan.
// Hasil diurutkan dari yang paling mirip, dan ada saran ejaan bila hasilnya kosong.

export type Searchable = {
  name: string
  sku: string
  qrCode?: string | null
  /** Teks tambahan yang ikut dicari, mis. nama kategori atau satuan. */
  extra?: string
}

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const compact = (text: string) => text.replace(/ /g, '')

export function searchTerms(query: string): string[] {
  return normalize(query).split(' ').filter(Boolean)
}

function termScore(term: string, item: Searchable): number {
  const name = normalize(item.name)
  const codes = [item.sku, item.qrCode ?? ''].map((c) => compact(normalize(c)))
  const extra = normalize(item.extra ?? '')
  if (codes.some((c) => c === term)) return 100
  if (codes.some((c) => c.startsWith(term))) return 40
  const words = name.split(' ')
  if (words[0]?.startsWith(term)) return 30
  if (words.some((w) => w.startsWith(term))) return 20
  if (name.includes(term)) return 10
  if (codes.some((c) => c.includes(term))) return 8
  if (extra.split(' ').some((w) => w.startsWith(term))) return 5
  if (extra.includes(term)) return 2
  return 0
}

/** Nilai kecocokan; 0 berarti tidak cocok. */
export function matchScore(query: string, item: Searchable): number {
  const terms = searchTerms(query)
  if (terms.length === 0) return 1
  let total = 0
  for (const term of terms) {
    const score = termScore(term, item)
    if (score === 0) return 0
    total += score
  }
  // Nama yang diawali seluruh kata kunci ("dupa wangi" → "Dupa wangi melati") naik ke atas.
  if (normalize(item.name).startsWith(terms.join(' '))) total += 25
  return total
}

/** Barang yang cocok, diurutkan dari yang paling mirip; urutan asal dipertahankan bila nilainya sama. */
export function searchItems<T>(items: T[], query: string, toSearchable: (item: T) => Searchable): T[] {
  if (searchTerms(query).length === 0) return items
  return items
    .map((item, index) => ({ item, index, score: matchScore(query, toSearchable(item)) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item)
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const current = row[j]!
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = current
    }
  }
  return row[b.length]!
}

/**
 * Saran ejaan saat pencarian kosong, mis. "dupaa" → "dupa", "kmenyan" → "kemenyan".
 * Kata yang salah diganti kata terdekat dari nama barang. Mengembalikan null bila tidak ada saran yang memberi hasil.
 */
export function suggestQuery<T>(items: T[], query: string, toSearchable: (item: T) => Searchable): string | null {
  const terms = searchTerms(query)
  if (terms.length === 0) return null
  const vocabulary = new Set<string>()
  for (const item of items) {
    const s = toSearchable(item)
    for (const word of normalize(`${s.name} ${s.extra ?? ''}`).split(' ')) if (word.length > 2) vocabulary.add(word)
  }
  let changed = false
  const fixed = terms.map((term) => {
    if (items.some((item) => termScore(term, toSearchable(item)) > 0)) return term
    const limit = term.length <= 4 ? 1 : 2
    let best: string | null = null
    let bestDistance = limit + 1
    for (const word of vocabulary) {
      if (Math.abs(word.length - term.length) > limit) continue
      const distance = editDistance(term, word)
      if (distance < bestDistance) {
        best = word
        bestDistance = distance
      }
    }
    if (best) changed = true
    return best ?? term
  })
  if (!changed) return null
  const suggestion = fixed.join(' ')
  return searchItems(items, suggestion, toSearchable).length > 0 ? suggestion : null
}

/** Potong teks menjadi bagian biasa dan bagian yang cocok dengan kata kunci, untuk ditebalkan. */
export function highlightParts(text: string, query: string): { text: string; hit: boolean }[] {
  const terms = searchTerms(query)
  if (terms.length === 0 || !text) return [{ text, hit: false }]
  const lower = text.toLowerCase()
  const marked = new Array<boolean>(text.length).fill(false)
  for (const term of terms) {
    let from = lower.indexOf(term)
    while (from !== -1) {
      for (let i = from; i < from + term.length; i++) marked[i] = true
      from = lower.indexOf(term, from + term.length)
    }
  }
  const parts: { text: string; hit: boolean }[] = []
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1]
    if (last && last.hit === marked[i]) last.text += text[i]
    else parts.push({ text: text[i]!, hit: marked[i]! })
  }
  return parts
}

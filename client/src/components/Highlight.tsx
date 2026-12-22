import { highlightParts } from '@/lib/search'

/** Menebalkan bagian teks yang cocok dengan kata kunci pencarian. */
export default function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, i) =>
        part.hit ? <mark key={i} className="rounded-sm bg-amber-200/70 px-px text-inherit">{part.text}</mark> : <span key={i}>{part.text}</span>,
      )}
    </>
  )
}

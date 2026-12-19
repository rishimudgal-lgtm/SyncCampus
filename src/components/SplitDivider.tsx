export function SplitDivider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const clamp = (n: number) => Math.min(75, Math.max(25, n))
  return <div className="split-divider" role="separator" aria-label="Resize canvas and document" aria-orientation="vertical"
    aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(value)} tabIndex={0}
    onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); onChange(clamp(value + (e.key === 'ArrowLeft' ? -2 : 2))) } }}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId) }}
    onPointerMove={e => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const rect = e.currentTarget.parentElement?.getBoundingClientRect()
      if (rect) onChange(clamp((e.clientX - rect.left) / rect.width * 100))
    }} onPointerUp={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId) }} />
}

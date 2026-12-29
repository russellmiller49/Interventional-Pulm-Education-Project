/** Stands in for the 3D wall block when the browser cannot draw it. */
export function BlockFallback({ children }: { children: string }) {
  return (
    <p className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-300">
      {children}
    </p>
  )
}

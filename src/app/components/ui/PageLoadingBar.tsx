interface PageLoadingBarProps {
  active?: boolean;
}

export function PageLoadingBar({ active = true }: PageLoadingBarProps) {
  if (!active) return null;

  return (
    <div className="pointer-events-none fixed left-0 right-0 top-0 z-[80] h-0.5 overflow-hidden bg-transparent">
      <div className="admin-loading-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#9B4D6B] via-[#C9A84C] to-[#E8B4C8]" />
    </div>
  );
}

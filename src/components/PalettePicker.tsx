import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { COLOR_PALETTES, type ColorPaletteId } from '../types/palette';

interface PalettePickerProps {
  palette: ColorPaletteId;
  isDark: boolean;
  onSelectPalette: (palette: ColorPaletteId) => void;
}

export function PalettePicker({
  palette,
  isDark,
  onSelectPalette,
}: PalettePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeOption = COLOR_PALETTES.find((p) => p.id === palette) ?? COLOR_PALETTES[0];

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={`Color palette: ${activeOption.label}`}
        aria-label={`Change color palette (current: ${activeOption.label})`}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors shrink-0 cursor-pointer ${
          open
            ? 'bg-accent-soft text-accent-text'
            : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
        }`}
      >
        <Palette className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Choose color palette"
          className="fixed top-[3.75rem] right-4 w-56 max-w-[calc(100vw-2rem)] sm:absolute sm:top-auto sm:right-0 sm:mt-2 bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl shadow-lg p-1.5 z-40"
        >
          <p className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Color palette
          </p>
          <div className="space-y-0.5">
            {COLOR_PALETTES.map((option) => {
              const isSelected = option.id === palette;
              const swatchColor = isDark ? option.darkSwatch : option.lightSwatch;
              return (
                <button
                  key={option.id}
                  role="menuitemradio"
                  type="button"
                  aria-checked={isSelected}
                  onClick={() => {
                    onSelectPalette(option.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-accent-soft text-[#0F172A] dark:text-[#F8FAFC]'
                      : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/20"
                    style={{ backgroundColor: swatchColor }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold leading-tight">
                      {option.label}
                    </span>
                    <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-tight mt-0.5 truncate">
                      {option.description}
                    </span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-accent-text shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

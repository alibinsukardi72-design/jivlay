import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';

export interface GlassSelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface GlassSelectProps<T extends string = string> {
  id?: string;
  ariaLabel?: string;
  title?: string;
  value: T | '';
  options: ReadonlyArray<GlassSelectOption<T>>;
  placeholder?: string;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  triggerTextClassName?: string;
  compact?: boolean;
}

export function GlassSelect<T extends string = string>({
  id,
  ariaLabel,
  title,
  value,
  options,
  placeholder = 'Pilih salah satu',
  onChange,
  disabled = false,
  className = '',
  triggerTextClassName = '',
  compact = false,
}: GlassSelectProps<T>) {
  const [open, setOpen] = React.useState(false);
  const autoId = useId();
  const titleId = `${id || autoId}-glass-select-title`;

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || title || placeholder}
        onClick={() => {
          if (!disabled) setOpen(true);
        }}
        className={`jivlay-glass-select-trigger w-full flex items-center justify-between gap-2 text-left transition-colors active:scale-[0.99] disabled:opacity-50 ${
          compact ? 'min-h-[38px] px-2.5 rounded-lg text-[14px] font-bold' : 'min-h-[48px] px-3.5 rounded-xl text-[16px] sm:text-[18px] font-semibold'
        } ${className}`}
      >
        <span className={`truncate min-w-0 flex-1 ${triggerTextClassName}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`shrink-0 opacity-90 transition-transform ${compact ? 'w-4 h-4' : 'w-5 h-5'} ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[15000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[4px] jivlay-keep-light-text animate-[fadeIn_140ms_ease-out]"
            role="presentation"
            onClick={() => setOpen(false)}
          >
            <div
              role="listbox"
              aria-labelledby={title ? titleId : undefined}
              aria-label={title ? undefined : ariaLabel || placeholder}
              onClick={(e) => e.stopPropagation()}
              className="jivlay-glass-select-panel w-full max-w-md max-h-[76dvh] rounded-2xl flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-white/20 shrink-0">
                <p
                  id={titleId}
                  className="text-[18px] font-bold text-[#FFFFFF] truncate [text-shadow:0_1px_3px_rgba(0,0,0,0.8)]"
                >
                  {title || ariaLabel || placeholder}
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup daftar pilihan"
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 border border-white/30 text-[#FFFFFF] shrink-0 active:scale-95 transition-transform"
                >
                  <X className="w-5 h-5 text-[#FFFFFF]" />
                </button>
              </div>

              {/* Scrollable Options List */}
              <div className="overflow-y-auto overscroll-contain">
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isLast = idx === options.length - 1;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors active:bg-white/15 ${
                        isSelected ? 'bg-violet-600/25' : 'bg-transparent hover:bg-white/10'
                      } ${!isLast ? 'border-b border-white/20' : ''}`}
                    >
                      <span
                        className="flex-1 min-w-0 text-[16px] sm:text-[17px] font-semibold leading-snug break-words"
                        style={{
                          color: '#FFFFFF',
                          textShadow: '0 1px 3px rgba(0,0,0,0.75)',
                        }}
                      >
                        {opt.label}
                      </span>

                      {/* Right Radio Circle: white outline, glowing bright violet when selected */}
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? 'border-2 border-violet-300 bg-violet-500 shadow-[0_0_12px_rgba(167,139,250,0.85)]'
                            : 'border-2 border-white/95 bg-transparent'
                        }`}
                      >
                        {isSelected && (
                          <span className="w-2.5 h-2.5 rounded-full bg-white" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

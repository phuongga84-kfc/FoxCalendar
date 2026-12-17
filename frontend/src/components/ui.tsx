import { useEffect } from "react";
import { Dialog, Tooltip, Slot } from "radix-ui";
import { cva } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import { X, LoaderCircle, CloudAlert } from "lucide-react";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
const variants = cva(
  "inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-colors disabled:opacity-50",
  {
    variants: {
      variant: { default: "primary", outline: "outline-btn", ghost: "ghost" },
    },
  },
);
export function Button({
  className,
  variant = "outline",
  asChild,
  busy,
  children,
  onClick,
  disabled,
  ...props
}: ComponentProps<"button"> & {
  variant?: "default" | "outline" | "ghost";
  asChild?: boolean;
  busy?: boolean;
}) {
  const [pending, set] = useState(false),
    loading = pending || busy;
  const style = twMerge(variants({ variant }), className);
  if (asChild)
    return (
      <Slot.Root className={style} {...props}>
        {children}
      </Slot.Root>
    );
  const node = (
    <button
      {...props}
      className={style}
      disabled={disabled || loading}
      aria-busy={!!loading}
      onClick={async (e) => {
        const result: unknown = onClick?.(e);
        if (result instanceof Promise) {
          set(true);
          try {
            await result;
          } finally {
            set(false);
          }
        }
      }}
    >
      {children}
      {loading && <LoaderCircle aria-hidden className="spin" />}
    </button>
  );
  if (!props["aria-label"]) return node;
  return (
    <Tooltip.Provider delayDuration={450}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{node}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="tip" sideOffset={6}>
            {props["aria-label"]}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const [open, set] = useState(true),
    reduced = useReducedMotion();
  const start = useRef(0);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(close, 300);
    return () => clearTimeout(timer);
  }, [open, close]);
  const dismiss = () => {
    if (reduced) close();
    else set(false);
  };
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && dismiss()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className="modal"
          onAnimationEnd={(e) => {
            if (!open && e.target === e.currentTarget) close();
          }}
        >
          <div
            className="sheet-grip"
            aria-hidden
            onPointerDown={(e) => {
              start.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (e.clientY - start.current > 54) dismiss();
            }}
          />
          <div className="line justify-between">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="Đóng">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export const ErrorState = ({ retry }: { retry: () => void }) => (
  <div className="empty" role="alert">
    <CloudAlert />
    Không tải được dữ liệu.<Button onClick={retry}>Thử lại</Button>
  </div>
);
export const Loading = ({ rows = 3 }: { rows?: number }) => (
  <div role="status" aria-label="Đang tải" className="loading">
    {Array.from({ length: rows }, (_, i) => (
      <div className="line" key={i}>
        <i />
        <span />
        <span />
      </div>
    ))}
  </div>
);

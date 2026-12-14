"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Re-promote the toast layer above any newly opened modal (both live in the top layer). */
export function raiseToastLayer() {
  const el = document.getElementById("toast-layer");
  if (!el) return;
  try {
    if (el.matches(":popover-open")) el.hidePopover();
    el.showPopover();
  } catch {
    /* popover unsupported */
  }
}

type Variant = "center" | "right" | "left" | "bottom";

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  variant?: Variant;
  panelClassName?: string;
  labelledBy?: string;
  label?: string;
  dismissible?: boolean;
}

/**
 * Native <dialog> opened with showModal() (focus containment, inert page, Esc, top layer),
 * animated with framer-motion. Esc / backdrop clicks route through onClose so exit animations play.
 */
export function Overlay({ open, onClose, children, variant = "center", panelClassName, labelledBy, label, dismissible = true }: OverlayProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const d = ref.current;
    if (open && mounted && d && !d.open) {
      d.showModal();
      raiseToastLayer();
    }
  }, [open, mounted]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      if (dismissible) onCloseRef.current();
    };
    d.addEventListener("cancel", onCancel);
    return () => d.removeEventListener("cancel", onCancel);
  }, [mounted, dismissible]);

  const handleExit = useCallback(() => {
    ref.current?.close();
    setMounted(false);
  }, []);

  if (!mounted) return null;

  const panelMotion =
    variant === "right"
      ? { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } }
      : variant === "left"
        ? { initial: { x: "-100%" }, animate: { x: 0 }, exit: { x: "-100%" } }
      : variant === "bottom"
        ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } }
        : { initial: { opacity: 0, y: 16, scale: 0.97 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 10, scale: 0.98 } };

  return (
    <dialog ref={ref} className="ui-dialog" aria-labelledby={labelledBy} aria-label={label}>
      <AnimatePresence onExitComplete={handleExit}>
        {open && (
          <motion.div
            key="backdrop"
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => dismissible && onClose()}
          />
        )}
        {open && (
          <div
            key="wrap"
            className={cn(
              "pointer-events-none fixed inset-0 flex",
              variant === "center" && "items-end justify-center p-0 sm:items-center sm:p-4",
              variant === "right" && "justify-end",
              variant === "left" && "justify-start",
              variant === "bottom" && "items-end justify-center",
            )}
          >
            <motion.div
              {...panelMotion}
              transition={variant === "center" ? { duration: 0.25, ease: [0.22, 1, 0.36, 1] } : { type: "spring", stiffness: 300, damping: 32 }}
              className={cn(
                "pointer-events-auto relative flex max-h-[100dvh] flex-col bg-surface text-text shadow-2xl",
                variant === "center" && "max-h-[92dvh] w-full rounded-t-[24px] sm:max-h-[calc(100dvh-2rem)] sm:rounded-[24px]",
                variant === "right" && "h-full w-full sm:rounded-l-[24px]",
                variant === "left" && "h-full",
                variant === "bottom" && "w-full rounded-t-[24px]",
                panelClassName,
              )}
            >
              {children}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </dialog>
  );
}

const sizes = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  full: "sm:max-w-6xl",
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof sizes;
  className?: string;
  bodyClassName?: string;
  dismissible?: boolean;
  hideClose?: boolean;
}

export function Modal({ open, onClose, title, description, children, footer, size = "md", className, bodyClassName, dismissible = true, hideClose }: ModalProps) {
  const titleId = useId();
  return (
    <Overlay open={open} onClose={onClose} labelledBy={title ? titleId : undefined} panelClassName={cn(sizes[size], className)} dismissible={dismissible}>
      {(title || !hideClose) && (
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div className="min-w-0">
            {title && (
              <h1 id={titleId} className="text-lg font-bold tracking-tight">
                {title}
              </h1>
            )}
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          {!hideClose && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="-mt-1 -mr-2 rounded-full p-2 text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      )}
      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-5", bodyClassName)}>{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
    </Overlay>
  );
}

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  width?: string;
  headerExtra?: ReactNode;
}

export function Drawer({ open, onClose, title, description, children, footer, width = "sm:max-w-xl", headerExtra }: DrawerProps) {
  const titleId = useId();
  return (
    <Overlay open={open} onClose={onClose} variant="right" labelledBy={title ? titleId : undefined} panelClassName={width}>
      <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
        <div className="min-w-0">
          {title && (
            <h1 id={titleId} className="truncate text-lg font-bold tracking-tight">
              {title}
            </h1>
          )}
          {description && <div className="mt-0.5 text-sm text-muted">{description}</div>}
        </div>
        <div className="flex items-center gap-2">
          {headerExtra}
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-full p-2 text-muted transition-colors hover:bg-surface-2 hover:text-text">
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
    </Overlay>
  );
}

"use client";

import { useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "./modal";
import { Button } from "./button";
import { cn } from "@/lib/utils";
import { getErrorMessage, uploadFile } from "@/lib/api";

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Are you sure?",
  description,
  confirmLabel = "Confirm",
  tone = "danger",
  loading,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  description?: ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <Modal open={open} onClose={onClose} size="sm" hideClose>
      <div className="flex flex-col items-center pt-6 text-center">
        <div className={cn("mb-4 flex h-14 w-14 items-center justify-center rounded-2xl", tone === "danger" ? "bg-red-500/12 text-danger" : "bg-primary-soft text-primary")}>
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="text-lg font-bold">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
        {children && <div className="mt-4 w-full text-left">{children}</div>}
        <div className="mt-6 grid w-full grid-cols-2 gap-2">
          <Button variant="outline" onClick={onClose} autoFocus>
            Cancel
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ImageUpload({
  value,
  onChange,
  className,
  label = "Upload image",
  aspect = "aspect-[4/3]",
}: {
  value?: string | null;
  onChange: (url: string | null) => void;
  className?: string;
  label?: string;
  aspect?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [drag, setDrag] = useState(false);

  const handle = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");
    if (file.size > 5 * 1024 * 1024) return toast.error("Image must be 5MB or smaller");
    setUploading(true);
    try {
      const { url } = await uploadFile(file);
      onChange(url);
      toast.success("Image uploaded");
    } catch (e) {
      toast.error(getErrorMessage(e, "Upload failed"));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className={cn("w-full", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handle(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "group relative flex w-full items-center justify-center overflow-hidden rounded-[16px] border-2 border-dashed transition-colors",
          aspect,
          drag ? "border-primary bg-primary-soft" : "border-border bg-surface-2/50 hover:border-primary/50",
        )}
      >
        {value ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-slate-950/50 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>
                <ImagePlus className="h-4 w-4" /> Replace
              </Button>
              <Button size="sm" variant="danger" onClick={() => onChange(null)}>
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => inputRef.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
            {uploading ? <Loader2 className="h-7 w-7 animate-spin text-primary" /> : <ImagePlus className="h-7 w-7" />}
            <span className="text-sm font-semibold">{uploading ? "Uploading…" : label}</span>
            <span className="text-xs">Drag & drop or click · max 5MB</span>
          </button>
        )}
        {uploading && value && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
          </div>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => handle(e.target.files?.[0])} />
    </div>
  );
}

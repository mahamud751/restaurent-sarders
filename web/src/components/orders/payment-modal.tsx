"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, CreditCard, Smartphone, Hash, X, SplitSquareHorizontal, CheckCircle2 } from "lucide-react";
import { Button, CountUp, Input, Modal } from "@/components/ui";
import { useMoney } from "@/lib/queries";
import { cn, round2 } from "@/lib/utils";
import { paymentMethodLabel } from "@/lib/constants";
import type { PaymentMethod } from "@/lib/types";

export interface PaymentInput {
  amount: number;
  method: PaymentMethod;
  tendered?: number;
  reference?: string;
}

const METHODS: { value: PaymentMethod; icon: typeof Banknote }[] = [
  { value: "CASH", icon: Banknote },
  { value: "CARD", icon: CreditCard },
  { value: "MOBILE", icon: Smartphone },
];

function quickTenders(amount: number) {
  if (amount <= 0) return [];
  const set = new Set<number>([round2(amount)]);
  for (const step of [1, 5, 10, 20, 50, 100]) {
    const v = Math.ceil(amount / step) * step;
    if (v > amount) set.add(v);
  }
  return Array.from(set)
    .sort((a, b) => a - b)
    .slice(0, 6);
}

export function PaymentModal({
  open,
  onClose,
  amountDue,
  total,
  alreadyPaid = 0,
  title = "Take payment",
  description,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  /** remaining balance to collect */
  amountDue: number;
  total: number;
  alreadyPaid?: number;
  title?: string;
  description?: string;
  onSubmit: (payments: PaymentInput[]) => Promise<void>;
}) {
  const money = useMoney();
  const [splits, setSplits] = useState<PaymentInput[]>([]);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [amount, setAmount] = useState("");
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const splitTotal = round2(splits.reduce((s, p) => s + p.amount, 0));
  const remaining = round2(Math.max(amountDue - splitTotal, 0));

  // reset when opened
  useEffect(() => {
    if (open) {
      setSplits([]);
      setMethod("CASH");
      setAmount(amountDue.toFixed(2));
      setTendered("");
      setReference("");
    }
  }, [open, amountDue]);

  const amt = Number(amount) || 0;
  const tend = tendered === "" ? amt : Number(tendered) || 0;
  const change = method === "CASH" ? round2(Math.max(tend - amt, 0)) : 0;
  const cashShort = method === "CASH" && tend < amt;
  const tenders = useMemo(() => quickTenders(amt || remaining), [amt, remaining]);

  const current = (): PaymentInput | null => {
    if (amt <= 0) return null;
    return {
      amount: round2(amt),
      method,
      tendered: method === "CASH" ? round2(tend) : undefined,
      reference: method !== "CASH" && reference.trim() ? reference.trim() : undefined,
    };
  };

  const addSplit = () => {
    const c = current();
    if (!c || cashShort) return;
    const next = [...splits, c];
    setSplits(next);
    const left = round2(Math.max(amountDue - next.reduce((s, p) => s + p.amount, 0), 0));
    setAmount(left > 0 ? left.toFixed(2) : "");
    setTendered("");
    setReference("");
    setMethod(method === "CASH" ? "CARD" : "CASH");
  };

  const submit = async () => {
    const c = current();
    const all = c ? [...splits, c] : splits;
    if (!all.length) return;
    setSubmitting(true);
    try {
      await onSubmit(all);
    } finally {
      setSubmitting(false);
    }
  };

  const collecting = round2(splitTotal + (amt > 0 ? amt : 0));
  const partial = collecting + 0.009 < amountDue;

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={title}
      description={description}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={addSplit} disabled={amt <= 0 || amt >= remaining || cashShort || submitting}>
            <SplitSquareHorizontal className="h-4 w-4" /> Add split
          </Button>
          <Button size="lg" onClick={submit} loading={submitting} disabled={(amt <= 0 && !splits.length) || cashShort} className="min-w-[180px]">
            <CheckCircle2 className="h-5 w-5" />
            {partial ? "Charge partial " : "Charge "}
            {money(collecting)}
          </Button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[1fr_1.15fr]">
        <div className="space-y-3">
          <div className="rounded-2xl bg-brand-gradient p-5 text-white shadow-glow">
            <p className="text-sm font-medium text-white/80">Balance due</p>
            <p className="mt-1 text-4xl font-extrabold tracking-tight">
              <CountUp value={remaining} format={(n) => money(n)} duration={0.5} />
            </p>
            <div className="mt-3 flex justify-between text-xs text-white/85">
              <span>Order total {money(total)}</span>
              {alreadyPaid > 0 && <span>Paid {money(alreadyPaid)}</span>}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Payments</p>
            <AnimatePresence initial={false}>
              {splits.map((p, i) => (
                <motion.div
                  key={`${i}-${p.method}-${p.amount}`}
                  layout
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20, height: 0 }}
                  className="flex items-center justify-between rounded-xl border border-border bg-surface-2/60 px-3 py-2.5 text-sm"
                >
                  <span className="font-semibold">
                    {paymentMethodLabel[p.method]}
                    {p.method === "CASH" && p.tendered && p.tendered > p.amount ? <span className="ml-1 text-xs font-normal text-muted">(change {money(p.tendered - p.amount)})</span> : null}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-bold tabular">{money(p.amount)}</span>
                    <button type="button" aria-label="Remove payment" onClick={() => setSplits((s) => s.filter((_, j) => j !== i))} className="rounded-md p-1 text-muted hover:bg-surface hover:text-danger">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
            {!splits.length && <p className="rounded-xl border border-dashed border-border px-3 py-3 text-center text-xs text-muted">Split the bill across methods with “Add split”.</p>}
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Payment method">
            {METHODS.map(({ value, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={method === value}
                onClick={() => setMethod(value)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-sm font-semibold transition-all active:scale-[0.97]",
                  method === value ? "border-primary bg-primary-soft text-primary" : "border-border hover:border-primary/40",
                )}
              >
                <Icon className="h-6 w-6" />
                {paymentMethodLabel[value]}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="pay-amount" className="mb-1.5 block text-[13px] font-semibold">
              Amount to apply
            </label>
            <div className="flex gap-2">
              <Input id="pay-amount" type="number" inputMode="decimal" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12 text-lg font-bold tabular" />
              <Button variant="secondary" size="lg" onClick={() => setAmount(remaining.toFixed(2))}>
                Full
              </Button>
              <Button variant="secondary" size="lg" onClick={() => setAmount(round2(remaining / 2).toFixed(2))}>
                ½
              </Button>
            </div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            {method === "CASH" ? (
              <motion.div key="cash" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
                <div>
                  <label htmlFor="pay-tendered" className="mb-1.5 block text-[13px] font-semibold">
                    Cash received
                  </label>
                  <Input id="pay-tendered" type="number" inputMode="decimal" step="0.01" min="0" placeholder={amt.toFixed(2)} value={tendered} onChange={(e) => setTendered(e.target.value)} className="h-12 text-lg font-bold tabular" invalid={cashShort} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {tenders.map((t, i) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTendered(t.toFixed(2))}
                      className={cn("rounded-xl border border-border bg-surface-2/60 py-2.5 text-sm font-bold tabular transition hover:border-primary hover:text-primary active:scale-[0.97]", Number(tendered) === t && "border-primary bg-primary-soft text-primary")}
                    >
                      {i === 0 ? "Exact" : money(t)}
                    </button>
                  ))}
                </div>
                <div className={cn("flex items-center justify-between rounded-2xl px-4 py-3", cashShort ? "bg-red-500/10 text-danger" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400")}>
                  <span className="text-sm font-semibold">{cashShort ? "Cash short by" : "Change due"}</span>
                  <span className="text-2xl font-extrabold tabular">{money(cashShort ? amt - tend : change)}</span>
                </div>
              </motion.div>
            ) : (
              <motion.div key="ref" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <label htmlFor="pay-ref" className="mb-1.5 block text-[13px] font-semibold">
                  Reference <span className="font-normal text-muted">(optional)</span>
                </label>
                <Input id="pay-ref" placeholder={method === "CARD" ? "Last 4 digits / auth code" : "Transaction ID"} value={reference} onChange={(e) => setReference(e.target.value)} icon={<Hash />} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Modal>
  );
}

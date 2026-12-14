"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { Printer } from "lucide-react";
import { BrandLogo, Button, Modal } from "@/components/ui";
import { useSettings, DEFAULT_SETTINGS } from "@/lib/queries";
import { formatMoney, titleCase } from "@/lib/utils";
import { orderTypeLabel, paymentMethodLabel } from "@/lib/constants";
import type { Order, Settings } from "@/lib/types";

export function ReceiptView({ order, settings }: { order: Order; settings: Settings }) {
  const m = (n: number) => formatMoney(n, settings.currencySymbol);
  const items = order.items.filter((i) => i.status !== "CANCELLED");
  const change = order.payments.reduce((s, p) => s + Number(p.change || 0), 0);
  const Row = ({ l, r, bold }: { l: ReactNode; r: ReactNode; bold?: boolean }) => (
    <div className={`flex justify-between gap-3 ${bold ? "font-bold" : ""}`}>
      <span>{l}</span>
      <span className="tabular">{r}</span>
    </div>
  );
  return (
    <div className="mx-auto w-full max-w-[320px] bg-white px-4 py-5 font-mono text-[12px] leading-relaxed text-slate-900">
      <div className="text-center">
        <BrandLogo src={settings.logo} alt={settings.restaurantName} size="lg" className="mx-auto mb-2 shadow-none" />
        <p className="text-[15px] font-bold tracking-tight">{settings.restaurantName}</p>
        {settings.address && <p>{settings.address}</p>}
        {(settings.phone || settings.email) && <p>{[settings.phone, settings.email].filter(Boolean).join(" · ")}</p>}
      </div>
      <div className="my-3 border-t border-dashed border-slate-400" />
      <Row l={`Order #${order.orderNumber}`} r={orderTypeLabel[order.type]} bold />
      <Row l="Date" r={format(new Date(order.createdAt), "dd MMM yyyy HH:mm")} />
      {order.table && <Row l="Table" r={order.table.name} />}
      {order.type === "DINE_IN" && <Row l="Guests" r={order.guests} />}
      {order.customer && <Row l="Customer" r={order.customer.name} />}
      {order.user && <Row l="Served by" r={order.user.name} />}
      {order.deliveryAddress && <Row l="Deliver to" r={order.deliveryAddress} />}
      <div className="my-3 border-t border-dashed border-slate-400" />
      {items.map((it) => (
        <div key={it.id} className="mb-1.5">
          <Row l={`${it.quantity} × ${it.name}`} r={m(it.total)} />
          {it.addons?.map((a) => (
            <p key={a.id} className="pl-4 text-[11px] text-slate-600">
              + {a.name}
              {Number(a.price) > 0 ? ` (${m(a.price)})` : ""}
            </p>
          ))}
          {it.notes && <p className="pl-4 text-[11px] text-slate-600 italic">“{it.notes}”</p>}
        </div>
      ))}
      <div className="my-3 border-t border-dashed border-slate-400" />
      <Row l="Subtotal" r={m(order.subtotal)} />
      {order.discountAmount > 0 && <Row l={`Discount${order.discount ? ` (${order.discount.code})` : ""}`} r={`-${m(order.discountAmount)}`} />}
      {order.serviceCharge > 0 && <Row l={`Service (${settings.serviceChargeRate}%)`} r={m(order.serviceCharge)} />}
      <Row l={`Tax (${settings.taxRate}%)`} r={m(order.taxAmount)} />
      <div className="my-2 border-t border-slate-900" />
      <div className="flex justify-between text-[15px] font-bold">
        <span>TOTAL</span>
        <span className="tabular">{m(order.total)}</span>
      </div>
      <div className="my-2 border-t border-dashed border-slate-400" />
      {order.payments.map((p) => (
        <div key={p.id}>
          <Row l={`Paid · ${paymentMethodLabel[p.method]}`} r={m(p.amount)} />
          {p.method === "CASH" && Number(p.tendered) > 0 && <Row l="  Tendered" r={m(p.tendered)} />}
          {p.reference && <Row l="  Ref" r={p.reference} />}
        </div>
      ))}
      {change > 0 && <Row l="Change" r={m(change)} bold />}
      {order.total - order.paidAmount > 0.009 && order.paymentStatus !== "REFUNDED" && <Row l="Balance due" r={m(order.total - order.paidAmount)} bold />}
      <p className="mt-1 text-center text-[11px] font-bold tracking-widest uppercase">{titleCase(order.paymentStatus)}</p>
      <div className="my-3 border-t border-dashed border-slate-400" />
      <p className="text-center">{settings.receiptFooter ?? "Thank you!"}</p>
      <p className="mt-1 text-center text-[10px] text-slate-500">Powered by {settings.restaurantName} POS</p>
    </div>
  );
}

function PrintPortal({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    let node = document.getElementById("print-root");
    if (!node) {
      node = document.createElement("div");
      node.id = "print-root";
      document.body.appendChild(node);
    }
    setEl(node);
  }, []);
  return el ? createPortal(children, el) : null;
}

export function ReceiptModal({ order, open, onClose, extraActions }: { order: Order | null; open: boolean; onClose: () => void; extraActions?: ReactNode }) {
  const { data } = useSettings();
  const settings = data ?? DEFAULT_SETTINGS;
  return (
    <>
      <Modal
        open={open && !!order}
        onClose={onClose}
        title="Receipt"
        description={order ? `Order #${order.orderNumber}` : undefined}
        size="sm"
        bodyClassName="bg-surface-2/60 pt-4"
        footer={
          <>
            {extraActions}
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={() => window.print()} autoFocus>
              <Printer className="h-4 w-4" /> Print
            </Button>
          </>
        }
      >
        {order && (
          <div className="overflow-hidden rounded-xl shadow-card">
            <ReceiptView order={order} settings={settings} />
          </div>
        )}
      </Modal>
      {open && order && (
        <PrintPortal>
          <ReceiptView order={order} settings={settings} />
        </PrintPortal>
      )}
    </>
  );
}

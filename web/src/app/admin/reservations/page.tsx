"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  CalendarClock,
  Plus,
  Users,
  Phone,
  Pencil,
  Trash2,
  Check,
  Armchair,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ReservationStatusBadge,
  Select,
  Table,
  TableSkeleton,
  Td,
  Textarea,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { api, cleanParams, getErrorMessage } from "@/lib/api";
import { useTables } from "@/lib/queries";
import { isMgmt } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import { RESERVATION_STATUSES } from "@/lib/constants";
import { titleCase, toDateInput, toDateTimeInput } from "@/lib/utils";
import type { Reservation, ReservationStatus } from "@/lib/types";

const schema = z.object({
  customerName: z.string().trim().min(2, "Name is required"),
  phone: z.string().trim().min(5, "Phone is required"),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  partySize: z.coerce.number().int().min(1).max(50),
  dateTime: z.string().min(1, "Date & time required"),
  tableId: z.string().optional(),
  status: z.enum(["PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED", "NO_SHOW"]).default("CONFIRMED"),
  notes: z.string().max(400).optional(),
});

export default function ReservationsPage() {
  const user = useAuth((s) => s.user);
  const mgmt = isMgmt(user?.role);
  const qc = useQueryClient();

  const [date, setDate] = useState(() => toDateInput(new Date()));
  const [statusFilter, setStatusFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [deleting, setDeleting] = useState<Reservation | null>(null);

  const { data: tables = [] } = useTables();

  const params = cleanParams({ date: date || undefined, status: statusFilter || undefined });

  const { data: reservations = [], isLoading } = useQuery({
    queryKey: ["reservations", params],
    queryFn: async () => (await api.get<Reservation[]>("/reservations", { params })).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      customerName: "",
      phone: "",
      email: "",
      partySize: 2,
      dateTime: toDateTimeInput(new Date()),
      tableId: "",
      status: "CONFIRMED" as ReservationStatus,
      notes: "",
    },
  });

  useEffect(() => {
    if (formOpen) {
      if (editing) {
        reset({
          customerName: editing.customerName,
          phone: editing.phone,
          email: editing.email ?? "",
          partySize: editing.partySize,
          dateTime: toDateTimeInput(new Date(editing.dateTime)),
          tableId: editing.tableId ?? "",
          status: editing.status,
          notes: editing.notes ?? "",
        });
      } else {
        const d = new Date();
        d.setHours(d.getHours() + 1, 0, 0, 0);
        reset({
          customerName: "",
          phone: "",
          email: "",
          partySize: 2,
          dateTime: toDateTimeInput(d),
          tableId: "",
          status: "CONFIRMED",
          notes: "",
        });
      }
    }
  }, [formOpen, editing, reset]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["reservations"] });
    qc.invalidateQueries({ queryKey: ["tables"] });
    qc.invalidateQueries({ queryKey: ["reports"] });
  };

  const save = useMutation({
    mutationFn: async (v: z.infer<typeof schema>) => {
      const payload = {
        customerName: v.customerName,
        phone: v.phone,
        email: v.email || undefined,
        partySize: v.partySize,
        dateTime: new Date(v.dateTime).toISOString(),
        tableId: v.tableId || null,
        status: v.status,
        notes: v.notes || undefined,
      };
      if (editing) return (await api.patch<Reservation>(`/reservations/${editing.id}`, payload)).data;
      return (await api.post<Reservation>("/reservations", payload)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Reservation updated" : "Reservation created");
      setFormOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ReservationStatus }) =>
      (await api.patch<Reservation>(`/reservations/${id}/status`, { status })).data,
    onSuccess: (r) => {
      toast.success(`${r.customerName} marked ${titleCase(r.status)}`);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/reservations/${id}`),
    onSuccess: () => {
      toast.success("Reservation deleted");
      setDeleting(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <PageContainer>
      <PageHeader
        title="Reservations"
        description="Manage table bookings, assign seating, and track guest arrivals."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Reservation
          </Button>
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="Filter date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-44"
            />
            {date && (
              <Button size="sm" variant="ghost" onClick={() => setDate("")}>
                All Dates
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setDate(toDateInput(new Date()))}>
              Today
            </Button>
          </div>
          <div className="w-44">
            <Select aria-label="Status filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {RESERVATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : reservations.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No reservations"
            description={date ? "No bookings found for the selected date." : "Create a booking or wait for online requests."}
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Reservation
              </Button>
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Guest</Th>
                <Th>Date & Time</Th>
                <Th>Party</Th>
                <Th>Table</Th>
                <Th>Status</Th>
                <Th>Workflow</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </THead>
            <tbody>
              {reservations.map((r, idx) => (
                <Tr key={r.id} index={idx}>
                  <Td>
                    <p className="font-bold">{r.customerName}</p>
                    <p className="inline-flex items-center gap-1 text-xs text-muted">
                      <Phone className="h-3 w-3" /> {r.phone}
                    </p>
                    {r.notes && <p className="mt-0.5 max-w-xs truncate text-xs text-amber-600 dark:text-amber-400">{r.notes}</p>}
                  </Td>
                  <Td className="whitespace-nowrap font-semibold tabular">
                    {format(new Date(r.dateTime), "dd MMM · HH:mm")}
                  </Td>
                  <Td>
                    <span className="inline-flex items-center gap-1 font-semibold tabular">
                      <Users className="h-3.5 w-3.5 text-muted" /> {r.partySize}
                    </span>
                  </Td>
                  <Td>
                    {r.table ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        <Armchair className="h-3.5 w-3.5" /> {r.table.name}
                      </span>
                    ) : (
                      <span className="text-xs text-muted">Unassigned</span>
                    )}
                  </Td>
                  <Td>
                    <ReservationStatusBadge status={r.status} />
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {r.status === "PENDING" && (
                        <Button size="xs" variant="soft" onClick={() => setStatus.mutate({ id: r.id, status: "CONFIRMED" })}>
                          <Check className="h-3.5 w-3.5" /> Confirm
                        </Button>
                      )}
                      {(r.status === "PENDING" || r.status === "CONFIRMED") && (
                        <Button size="xs" variant="primary" onClick={() => setStatus.mutate({ id: r.id, status: "SEATED" })}>
                          Seat
                        </Button>
                      )}
                      {r.status === "SEATED" && (
                        <Button size="xs" variant="success" onClick={() => setStatus.mutate({ id: r.id, status: "COMPLETED" })}>
                          Complete
                        </Button>
                      )}
                      {(r.status === "PENDING" || r.status === "CONFIRMED") && (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-danger"
                          onClick={() => setStatus.mutate({ id: r.id, status: "CANCELLED" })}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </Td>
                  <Td className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Edit"
                        onClick={() => {
                          setEditing(r);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {mgmt && (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Delete"
                          className="text-danger"
                          onClick={() => setDeleting(r)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Reservation" : "New Reservation"}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="res-form" loading={save.isPending}>
              {editing ? "Save Changes" : "Create Reservation"}
            </Button>
          </>
        }
      >
        <form id="res-form" onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Guest Name" required error={errors.customerName?.message}>
              {(id) => <Input id={id} {...register("customerName")} invalid={!!errors.customerName} />}
            </Field>
            <Field label="Phone" required error={errors.phone?.message}>
              {(id) => <Input id={id} {...register("phone")} invalid={!!errors.phone} />}
            </Field>
            <Field label="Email" error={errors.email?.message}>
              {(id) => <Input id={id} type="email" {...register("email")} invalid={!!errors.email} />}
            </Field>
            <Field label="Party Size" required error={errors.partySize?.message}>
              {(id) => <Input id={id} type="number" min={1} max={50} {...register("partySize")} invalid={!!errors.partySize} />}
            </Field>
            <Field label="Date & Time" required error={errors.dateTime?.message}>
              {(id) => <Input id={id} type="datetime-local" {...register("dateTime")} invalid={!!errors.dateTime} />}
            </Field>
            <Field label="Assign Table">
              {(id) => (
                <Select id={id} {...register("tableId")}>
                  <option value="">Unassigned</option>
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.area} · {t.capacity} seats)
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field label="Status">
            {(id) => (
              <Select id={id} {...register("status")}>
                {RESERVATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Notes">
            {(id) => <Textarea id={id} placeholder="Special occasion, dietary notes…" {...register("notes")} />}
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title="Delete reservation?"
        description={`Remove reservation for ${deleting?.customerName}?`}
        confirmLabel="Delete"
      />
    </PageContainer>
  );
}

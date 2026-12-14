"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { CalendarCheck, CheckCircle2, Clock, Mail, Phone, Users, Sparkles, MapPin } from "lucide-react";
import { toast } from "sonner";
import { PublicShell } from "@/components/public/public-shell";
import { Badge, Button, Card, Field, Input, Textarea } from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { useSettings, DEFAULT_SETTINGS } from "@/lib/queries";
import { toDateTimeInput } from "@/lib/utils";
import type { Reservation } from "@/lib/types";

const schema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name"),
  phone: z.string().trim().min(6, "Please enter a valid phone number"),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  partySize: z.coerce.number().int().min(1, "At least 1 guest").max(30, "For parties over 30, call us directly"),
  dateTime: z.string().min(1, "Choose date & time"),
  notes: z.string().max(400).optional(),
});

function defaultReservationDateTime() {
  const d = new Date();
  d.setHours(d.getHours() + 2, 0, 0, 0);
  return toDateTimeInput(d);
}

export default function ReservationPage() {
  const { data: settingsData } = useSettings();
  const settings = settingsData ?? DEFAULT_SETTINGS;
  const [confirmed, setConfirmed] = useState<Reservation | null>(null);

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
      dateTime: defaultReservationDateTime(),
      notes: "",
    },
  });

  const book = useMutation({
    mutationFn: async (values: z.infer<typeof schema>) => {
      const res = await api.post<Reservation>("/reservations/public", {
        customerName: values.customerName,
        phone: values.phone,
        email: values.email || undefined,
        partySize: values.partySize,
        dateTime: new Date(values.dateTime).toISOString(),
        notes: values.notes || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setConfirmed(data);
      toast.success("Reservation request received!");
    },
    onError: (e) => toast.error(getErrorMessage(e, "Could not submit reservation")),
  });

  return (
    <PublicShell>
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16 lg:px-8">
        <div className="mb-8 text-center">
          <Badge tone="primary" className="mb-2">
            Table Reservations
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Reserve Your Table</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted sm:text-base">
            Join us for lunch, dinner, or special occasions at {settings.restaurantName}.
          </p>
        </div>

        <AnimatePresence mode="wait">
          {confirmed ? (
            <motion.div
              key="confirmed"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Card className="mx-auto max-w-xl p-8 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight">We&apos;ve got your request!</h2>
                <p className="mt-2 text-sm text-muted">
                  Thank you, <span className="font-semibold text-text">{confirmed.customerName}</span>. Our host team
                  will confirm your table shortly.
                </p>

                <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-surface-2/60 p-4 text-left text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted">Date & Time</p>
                    <p className="font-bold">{format(new Date(confirmed.dateTime), "EEE, dd MMM yyyy · HH:mm")}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Party Size</p>
                    <p className="font-bold">{confirmed.partySize} guests</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Phone</p>
                    <p className="font-bold">{confirmed.phone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Status</p>
                    <Badge tone="amber" dot className="mt-0.5">
                      Pending Confirmation
                    </Badge>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setConfirmed(null);
                      reset({
                        customerName: "",
                        phone: "",
                        email: "",
                        partySize: 2,
                        dateTime: defaultReservationDateTime(),
                        notes: "",
                      });
                    }}
                  >
                    Make Another Booking
                  </Button>
                  <Link href="/menu">
                    <Button>Browse the Menu</Button>
                  </Link>
                </div>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid gap-6 lg:grid-cols-12"
            >
              <Card className="p-6 sm:p-8 lg:col-span-8">
                <form onSubmit={handleSubmit((v) => book.mutate(v))} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full Name" required error={errors.customerName?.message}>
                      {(id) => (
                        <Input id={id} placeholder="Alex Rivera" {...register("customerName")} invalid={!!errors.customerName} />
                      )}
                    </Field>
                    <Field label="Phone Number" required error={errors.phone?.message}>
                      {(id) => (
                        <Input
                          id={id}
                          icon={<Phone />}
                          placeholder="+1 555 234 5678"
                          {...register("phone")}
                          invalid={!!errors.phone}
                        />
                      )}
                    </Field>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Email" error={errors.email?.message} className="sm:col-span-1">
                      {(id) => (
                        <Input
                          id={id}
                          type="email"
                          icon={<Mail />}
                          placeholder="you@example.com"
                          {...register("email")}
                          invalid={!!errors.email}
                        />
                      )}
                    </Field>
                    <Field label="Guests" required error={errors.partySize?.message}>
                      {(id) => (
                        <Input
                          id={id}
                          type="number"
                          min={1}
                          max={30}
                          icon={<Users />}
                          {...register("partySize")}
                          invalid={!!errors.partySize}
                        />
                      )}
                    </Field>
                    <Field label="Date & Time" required error={errors.dateTime?.message}>
                      {(id) => (
                        <Input
                          id={id}
                          type="datetime-local"
                          {...register("dateTime")}
                          invalid={!!errors.dateTime}
                        />
                      )}
                    </Field>
                  </div>

                  <Field label="Special Requests" hint="Dietary notes, celebration, seating preference (Main Hall, Terrace, VIP)" error={errors.notes?.message}>
                    {(id) => (
                      <Textarea
                        id={id}
                        placeholder="Anniversary dinner, window table if possible…"
                        {...register("notes")}
                        invalid={!!errors.notes}
                      />
                    )}
                  </Field>

                  <Button type="submit" size="lg" loading={book.isPending} className="w-full sm:w-auto">
                    <CalendarCheck className="h-5 w-5" /> Request Reservation
                  </Button>
                </form>
              </Card>

              <div className="space-y-4 lg:col-span-4">
                <Card className="p-6">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-bold">Dining Information</h2>
                  <ul className="mt-3 space-y-2.5 text-sm text-muted">
                    <li className="flex items-start gap-2">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>We hold reserved tables for 15 minutes past your booking time.</span>
                    </li>
                    {settings.address && (
                      <li className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>{settings.address}</span>
                      </li>
                    )}
                    {settings.phone && (
                      <li className="flex items-start gap-2">
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>Large groups? Call {settings.phone}</span>
                      </li>
                    )}
                  </ul>
                </Card>

                <Card className="bg-brand-gradient p-6 text-white shadow-glow">
                  <p className="text-xs font-bold tracking-wider uppercase text-white/80">Private Dining</p>
                  <p className="mt-1 text-lg font-extrabold">VIP Room & Terrace</p>
                  <p className="mt-1.5 text-sm text-white/85">
                    Hosting a birthday or team dinner? Mention your seating preference in the notes and our host will
                    prepare the space.
                  </p>
                </Card>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </PublicShell>
  );
}

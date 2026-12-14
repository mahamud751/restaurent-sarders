"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Save, Building2, User as UserIcon, Lock } from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Button,
  Card,
  CardHeader,
  Field,
  ImageUpload,
  Input,
  PageHeader,
  Tabs,
  Textarea,
} from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { qk, useSettings } from "@/lib/queries";
import { can } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import type { Settings, User } from "@/lib/types";

const restaurantSchema = z.object({
  restaurantName: z.string().trim().min(2, "Restaurant name is required"),
  tagline: z.string().trim().optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  currency: z.string().trim().min(1, "Currency code required"),
  currencySymbol: z.string().trim().min(1, "Symbol required"),
  taxRate: z.coerce.number().min(0).max(100),
  serviceChargeRate: z.coerce.number().min(0).max(100),
  loyaltyRate: z.coerce.number().min(0).max(100),
  receiptFooter: z.string().trim().optional(),
  logo: z.string().nullable().optional(),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  phone: z.string().trim().optional(),
  avatar: z.string().nullable().optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password required"),
    newPassword: z.string().min(6, "At least 6 characters"),
    confirmPassword: z.string().min(6, "Confirm your new password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type TabKey = "restaurant" | "profile" | "password";

export default function SettingsPage() {
  const user = useAuth((s) => s.user);
  const setUser = useAuth((s) => s.setUser);
  const isAdmin = can.admin(user?.role);
  const qc = useQueryClient();

  const [tab, setTab] = useState<TabKey>(isAdmin ? "restaurant" : "profile");
  const { data: settings } = useSettings();

  const restForm = useForm({
    resolver: zodResolver(restaurantSchema),
    defaultValues: {
      restaurantName: "",
      tagline: "",
      address: "",
      phone: "",
      email: "",
      currency: "USD",
      currencySymbol: "$",
      taxRate: 5,
      serviceChargeRate: 0,
      loyaltyRate: 1,
      receiptFooter: "",
      logo: null as string | null,
    },
  });

  const profForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? "",
      phone: user?.phone ?? "",
      avatar: user?.avatar ?? null,
    },
  });

  const pwdForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  useEffect(() => {
    if (settings) {
      restForm.reset({
        restaurantName: settings.restaurantName,
        tagline: settings.tagline ?? "",
        address: settings.address ?? "",
        phone: settings.phone ?? "",
        email: settings.email ?? "",
        currency: settings.currency,
        currencySymbol: settings.currencySymbol,
        taxRate: settings.taxRate,
        serviceChargeRate: settings.serviceChargeRate,
        loyaltyRate: settings.loyaltyRate,
        receiptFooter: settings.receiptFooter ?? "",
        logo: settings.logo ?? null,
      });
    }
  }, [settings, restForm]);

  useEffect(() => {
    if (user) {
      profForm.reset({
        name: user.name,
        phone: user.phone ?? "",
        avatar: user.avatar ?? null,
      });
    }
  }, [user, profForm]);

  const saveSettings = useMutation({
    mutationFn: async (v: z.infer<typeof restaurantSchema>) =>
      (
        await api.patch<Settings>("/settings", {
          ...v,
          tagline: v.tagline || null,
          address: v.address || null,
          phone: v.phone || null,
          email: v.email || null,
          receiptFooter: v.receiptFooter || null,
        })
      ).data,
    onSuccess: (updated) => {
      qc.setQueryData(qk.settings, updated);
      toast.success("Restaurant settings saved");
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const saveProfile = useMutation({
    mutationFn: async (v: z.infer<typeof profileSchema>) =>
      (
        await api.patch<User>("/auth/profile", {
          name: v.name,
          phone: v.phone || null,
          avatar: v.avatar ?? null,
        })
      ).data,
    onSuccess: (updated) => {
      setUser(updated);
      toast.success("Profile updated");
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const changePwd = useMutation({
    mutationFn: async (v: z.infer<typeof passwordSchema>) =>
      api.post("/auth/change-password", {
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
      }),
    onSuccess: () => {
      pwdForm.reset();
      toast.success("Password updated");
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const tabs: { value: TabKey; label: React.ReactNode }[] = [
    ...(isAdmin
      ? [
          {
            value: "restaurant" as TabKey,
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-4 w-4" /> Restaurant
              </span>
            ),
          },
        ]
      : []),
    {
      value: "profile",
      label: (
        <span className="inline-flex items-center gap-1.5">
          <UserIcon className="h-4 w-4" /> My Profile
        </span>
      ),
    },
    {
      value: "password",
      label: (
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-4 w-4" /> Security
        </span>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        description="Configure restaurant preferences, tax & service rates, and your personal account."
      />

      <div className="mb-6">
        <Tabs<TabKey> value={tab} onChange={setTab} items={tabs} />
      </div>

      {tab === "restaurant" && isAdmin && (
        <Card className="max-w-4xl">
          <CardHeader title="Restaurant Configuration" description="Used across the public website, POS totals, and printed receipts." />
          <form onSubmit={restForm.handleSubmit((v) => saveSettings.mutate(v))} className="space-y-6 px-5 pb-6">
            <div className="grid gap-6 md:grid-cols-3">
              <div className="md:col-span-1">
                <Field label="Brand Logo">
                  {() => (
                    <ImageUpload
                      value={restForm.watch("logo")}
                      onChange={(url) => restForm.setValue("logo", url)}
                      label="Upload logo"
                      aspect="aspect-square"
                    />
                  )}
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 md:col-span-2">
                <Field label="Restaurant Name" required error={restForm.formState.errors.restaurantName?.message}>
                  {(id) => <Input id={id} {...restForm.register("restaurantName")} />}
                </Field>
                <Field label="Tagline">
                  {(id) => <Input id={id} placeholder="Modern kitchen, timeless taste" {...restForm.register("tagline")} />}
                </Field>
                <Field label="Phone">
                  {(id) => <Input id={id} {...restForm.register("phone")} />}
                </Field>
                <Field label="Email" error={restForm.formState.errors.email?.message}>
                  {(id) => <Input id={id} type="email" {...restForm.register("email")} />}
                </Field>
                <Field label="Address" className="sm:col-span-2">
                  {(id) => <Input id={id} {...restForm.register("address")} />}
                </Field>
              </div>
            </div>

            <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-5">
              <Field label="Currency Code" required error={restForm.formState.errors.currency?.message}>
                {(id) => <Input id={id} placeholder="USD" {...restForm.register("currency")} />}
              </Field>
              <Field label="Symbol" required error={restForm.formState.errors.currencySymbol?.message}>
                {(id) => <Input id={id} placeholder="$" {...restForm.register("currencySymbol")} />}
              </Field>
              <Field label="Tax Rate (%)" required error={restForm.formState.errors.taxRate?.message}>
                {(id) => <Input id={id} type="number" step="0.1" {...restForm.register("taxRate")} />}
              </Field>
              <Field label="Service Charge (%)" required error={restForm.formState.errors.serviceChargeRate?.message}>
                {(id) => <Input id={id} type="number" step="0.1" {...restForm.register("serviceChargeRate")} />}
              </Field>
              <Field label="Loyalty Rate" hint="Points per currency unit" required>
                {(id) => <Input id={id} type="number" step="0.1" {...restForm.register("loyaltyRate")} />}
              </Field>
            </div>

            <Field label="Receipt Footer Message">
              {(id) => <Textarea id={id} placeholder="Thank you for dining with us!" {...restForm.register("receiptFooter")} />}
            </Field>

            <div className="flex justify-end">
              <Button type="submit" loading={saveSettings.isPending}>
                <Save className="h-4 w-4" /> Save Settings
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === "profile" && (
        <Card className="max-w-2xl">
          <CardHeader title="My Profile" description="Update your display name, phone number, and avatar." />
          <form onSubmit={profForm.handleSubmit((v) => saveProfile.mutate(v))} className="space-y-5 px-5 pb-6">
            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <Field label="Avatar">
                  {() => (
                    <ImageUpload
                      value={profForm.watch("avatar")}
                      onChange={(url) => profForm.setValue("avatar", url)}
                      label="Avatar"
                      aspect="aspect-square"
                    />
                  )}
                </Field>
              </div>
              <div className="space-y-4 sm:col-span-2">
                <Field label="Full Name" required error={profForm.formState.errors.name?.message}>
                  {(id) => <Input id={id} {...profForm.register("name")} />}
                </Field>
                <Field label="Phone">
                  {(id) => <Input id={id} {...profForm.register("phone")} />}
                </Field>
                <Field label="Email">
                  {(id) => <Input id={id} value={user?.email ?? ""} disabled />}
                </Field>
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={saveProfile.isPending}>
                <Save className="h-4 w-4" /> Save Profile
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === "password" && (
        <Card className="max-w-xl">
          <CardHeader title="Change Password" description="Choose a strong password of at least 6 characters." />
          <form onSubmit={pwdForm.handleSubmit((v) => changePwd.mutate(v))} className="space-y-4 px-5 pb-6">
            <Field label="Current Password" required error={pwdForm.formState.errors.currentPassword?.message}>
              {(id) => <Input id={id} type="password" {...pwdForm.register("currentPassword")} />}
            </Field>
            <Field label="New Password" required error={pwdForm.formState.errors.newPassword?.message}>
              {(id) => <Input id={id} type="password" {...pwdForm.register("newPassword")} />}
            </Field>
            <Field label="Confirm New Password" required error={pwdForm.formState.errors.confirmPassword?.message}>
              {(id) => <Input id={id} type="password" {...pwdForm.register("confirmPassword")} />}
            </Field>
            <div className="flex justify-end pt-1">
              <Button type="submit" loading={changePwd.isPending}>
                <Lock className="h-4 w-4" /> Update Password
              </Button>
            </div>
          </form>
        </Card>
      )}
    </PageContainer>
  );
}

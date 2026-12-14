"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  UserCog,
  Plus,
  Search,
  Pencil,
  KeyRound,
  BarChart2,
  UserX,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  RoleBadge,
  Select,
  Skeleton,
  Switch,
  Table,
  TableSkeleton,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { api, cleanParams, getErrorMessage } from "@/lib/api";
import { useMoney } from "@/lib/queries";
import { useDebounce } from "@/lib/hooks";
import { useAuth } from "@/store/auth";
import { ROLES } from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { Role, User } from "@/lib/types";

const createSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  email: z.string().trim().email("Valid email required"),
  password: z.string().min(6, "At least 6 characters").optional().or(z.literal("")),
  role: z.enum(["ADMIN", "MANAGER", "CASHIER", "WAITER", "KITCHEN"]),
  pin: z.string().trim().regex(/^(\d{4,6})?$/, "PIN must be 4-6 digits").optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  isActive: z.boolean().default(true),
});

export default function StaffPage() {
  const money = useMoney();
  const me = useAuth((s) => s.user);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const debounced = useDebounce(search, 250);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deactivating, setDeactivating] = useState<User | null>(null);
  const [statsUserId, setStatsUserId] = useState<string | null>(null);

  const params = cleanParams({ search: debounced || undefined, role: roleFilter || undefined });

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["users", params],
    queryFn: async () => (await api.get<User[]>("/users", { params })).data,
  });

  const { data: userDetail, isLoading: statsLoading } = useQuery({
    queryKey: ["users", "detail", statsUserId],
    queryFn: async () => (await api.get<User>(`/users/${statsUserId}`)).data,
    enabled: !!statsUserId,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "CASHIER" as Role,
      pin: "",
      phone: "",
      isActive: true,
    },
  });

  useEffect(() => {
    if (formOpen) {
      if (editing) {
        reset({
          name: editing.name,
          email: editing.email,
          password: "",
          role: editing.role,
          pin: "",
          phone: editing.phone ?? "",
          isActive: editing.isActive,
        });
      } else {
        reset({
          name: "",
          email: "",
          password: "",
          role: "CASHIER",
          pin: "",
          phone: "",
          isActive: true,
        });
      }
    }
  }, [formOpen, editing, reset]);

  const save = useMutation({
    mutationFn: async (v: z.infer<typeof createSchema>) => {
      if (!editing && !v.password) throw new Error("Password is required for new staff");
      const payload: Record<string, unknown> = {
        name: v.name,
        email: v.email,
        role: v.role,
        phone: v.phone || undefined,
        isActive: v.isActive,
      };
      if (v.password) payload.password = v.password;
      if (v.pin) payload.pin = v.pin;
      if (editing) return (await api.patch<User>(`/users/${editing.id}`, payload)).data;
      return (await api.post<User>("/users", payload)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Staff member updated" : "Staff member created");
      setFormOpen(false);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const toggleActive = useMutation({
    mutationFn: async (u: User) => {
      if (u.isActive) return api.delete(`/users/${u.id}`);
      return api.patch(`/users/${u.id}`, { isActive: true });
    },
    onSuccess: (_, u) => {
      toast.success(u.isActive ? `${u.name} deactivated` : `${u.name} reactivated`);
      setDeactivating(null);
      qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const allowedRoles = me?.role === "ADMIN" ? ROLES : ROLES.filter((r) => r !== "ADMIN");

  return (
    <PageContainer>
      <PageHeader
        title="Staff & Roles"
        description="Manage employee accounts, POS PIN access, and role permissions."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Staff
          </Button>
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <Input
              icon={<Search />}
              placeholder="Search name or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-44">
            <Select aria-label="Role filter" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {titleCase(r)}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : users.length === 0 ? (
          <EmptyState icon={UserCog} title="No staff found" description="Adjust filters or add a new team member." />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Staff Member</Th>
                <Th>Role</Th>
                <Th>PIN</Th>
                <Th>Status</Th>
                <Th>Last Login</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </THead>
            <tbody>
              {users.map((u, idx) => {
                const isSelf = u.id === me?.id;
                const locked = u.role === "ADMIN" && me?.role !== "ADMIN";
                return (
                  <Tr key={u.id} index={idx}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} src={u.avatar} />
                        <div className="min-w-0">
                          <p className="truncate font-bold">
                            {u.name} {isSelf && <span className="text-xs font-normal text-muted">(You)</span>}
                          </p>
                          <p className="truncate text-xs text-muted">{u.email}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <RoleBadge role={u.role} />
                    </Td>
                    <Td>
                      {u.hasPin ? (
                        <Badge tone="emerald">
                          <KeyRound className="h-3 w-3" /> Set
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted">None</span>
                      )}
                    </Td>
                    <Td>
                      <Badge tone={u.isActive ? "emerald" : "slate"} dot>
                        {u.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </Td>
                    <Td className="text-xs text-muted">
                      {u.lastLoginAt ? format(new Date(u.lastLoginAt), "dd MMM, HH:mm") : "Never"}
                    </Td>
                    <Td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Performance stats"
                          onClick={() => setStatsUserId(u.id)}
                        >
                          <BarChart2 className="h-4 w-4" />
                        </Button>
                        {!locked && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Edit"
                            onClick={() => {
                              setEditing(u);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {!isSelf && !locked && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={u.isActive ? "Deactivate" : "Activate"}
                            className={u.isActive ? "text-danger" : "text-emerald-600"}
                            onClick={() => (u.isActive ? setDeactivating(u) : toggleActive.mutate(u))}
                          >
                            {u.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                          </Button>
                        )}
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      {/* Create / Edit Staff Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add Staff Member"}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="staff-form" loading={save.isPending}>
              {editing ? "Save Changes" : "Create Staff"}
            </Button>
          </>
        }
      >
        <form id="staff-form" onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full Name" required error={errors.name?.message}>
              {(id) => <Input id={id} {...register("name")} invalid={!!errors.name} />}
            </Field>
            <Field label="Email" required error={errors.email?.message}>
              {(id) => <Input id={id} type="email" {...register("email")} invalid={!!errors.email} />}
            </Field>
            <Field
              label={editing ? "New Password (optional)" : "Password"}
              required={!editing}
              error={errors.password?.message}
            >
              {(id) => <Input id={id} type="password" placeholder="••••••" {...register("password")} />}
            </Field>
            <Field label="Role" required>
              {(id) => (
                <Select id={id} {...register("role")}>
                  {allowedRoles.map((r) => (
                    <option key={r} value={r}>
                      {titleCase(r)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Quick POS PIN (4-6 digits)" hint={editing?.hasPin ? "Leave blank to keep existing PIN" : undefined} error={errors.pin?.message}>
              {(id) => <Input id={id} inputMode="numeric" placeholder="1234" {...register("pin")} />}
            </Field>
            <Field label="Phone">
              {(id) => <Input id={id} placeholder="+1 555 0100" {...register("phone")} />}
            </Field>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
            <span className="text-sm font-semibold">Active Account</span>
            <Switch checked={!!watch("isActive")} onChange={(v) => setValue("isActive", v)} label="Active" />
          </div>
        </form>
      </Modal>

      {/* Staff Stats Drawer */}
      <Drawer
        open={!!statsUserId}
        onClose={() => setStatsUserId(null)}
        title={userDetail?.name ?? "Staff Profile"}
        description={userDetail?.email}
      >
        {statsLoading || !userDetail ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-2xl border border-border p-4">
              <Avatar name={userDetail.name} src={userDetail.avatar} className="h-14 w-14 text-base" />
              <div>
                <p className="text-lg font-extrabold">{userDetail.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  <RoleBadge role={userDetail.role} />
                  <Badge tone={userDetail.isActive ? "emerald" : "slate"}>
                    {userDetail.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Card className="p-4">
                <p className="text-xs text-muted">Orders Handled</p>
                <p className="mt-1 text-2xl font-extrabold tabular">{userDetail.stats?.ordersCount ?? 0}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted">Total Sales</p>
                <p className="mt-1 text-2xl font-extrabold text-primary tabular">
                  {money(userDetail.stats?.salesTotal ?? 0)}
                </p>
              </Card>
            </div>

            <div className="space-y-2 rounded-2xl border border-border p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Phone</span>
                <span className="font-semibold">{userDetail.phone ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">PIN Login</span>
                <span className="font-semibold">{userDetail.hasPin ? "Enabled" : "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Joined</span>
                <span className="font-semibold">{format(new Date(userDetail.createdAt), "dd MMM yyyy")}</span>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!deactivating}
        onClose={() => setDeactivating(null)}
        onConfirm={() => deactivating && toggleActive.mutate(deactivating)}
        loading={toggleActive.isPending}
        title={`Deactivate ${deactivating?.name}?`}
        description="They will no longer be able to log in until reactivated."
        confirmLabel="Deactivate"
      />
    </PageContainer>
  );
}

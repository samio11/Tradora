"use client";

import { useState } from "react";
import { AdminDashboard } from "@/components/dashboard/AdminDashboard";
import { OwnerDashboard } from "@/components/dashboard/OwnerDashboard";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import { useUser } from "@/context/UserContext";
import { useGetDashboardQuery } from "@/store/api/tradoraApi";

export default function DashboardPage() {
  const { activeOrganization, memberRole } = useUser();
  const currency = activeOrganization?.currency ?? "BDT";

  const [appliedFilter, setAppliedFilter] = useState<{ startDate?: string; endDate?: string }>({});

  const { data, isLoading, isError, refetch } = useGetDashboardQuery(appliedFilter, {
    skip: !activeOrganization,
  });

  const payload = data?.data;

  if (memberRole === "OWNER") {
    return (
      <OwnerDashboard
        payload={payload}
        currency={currency}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        onApplyFilter={setAppliedFilter}
      />
    );
  }

  if (memberRole === "ADMIN") {
    return (
      <AdminDashboard
        payload={payload}
        currency={currency}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <RoleDashboard
      role={memberRole === "MANAGER" ? "MANAGER" : "STAFF"}
      payload={payload}
      currency={currency}
      isLoading={isLoading}
    />
  );
}

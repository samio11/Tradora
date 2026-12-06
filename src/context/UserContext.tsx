"use client";

import React, { createContext, useContext, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { OrgRole } from "@/lib/constants";
import { useGetMeQuery } from "@/store/api/tradoraApi";
import { setActiveOrgContext } from "@/store/slices/appSlice";
import { RootState } from "@/store/store";
import { AuthUser, Organization, OrganizationMembership } from "@/types";

interface UserContextValue {
  user: AuthUser | null;
  activeOrganization: Organization | null;
  organizations: OrganizationMembership[];
  memberRole: OrgRole | null;
  isLoading: boolean;
  isError: boolean;
  refetchUser: () => void;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

export default function UserProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const activeOrgIdInStore = useSelector((s: RootState) => s.app.activeOrganizationId);
  const { data, isLoading, isError, refetch } = useGetMeQuery(undefined, {
    refetchOnFocus: false,
  });

  const user = data?.data?.user ?? null;
  const organizations = data?.data?.organizations ?? [];

  const resolvedMembership =
    organizations.find((m) => m.organization.id === activeOrgIdInStore) ??
    organizations.find((m) => m.organization.id === data?.data?.activeOrganization?.id) ??
    organizations[0] ??
    null;

  const activeOrganization = resolvedMembership?.organization ?? null;
  const memberRole = resolvedMembership?.role ?? null;

  useEffect(() => {
    if (activeOrganization && activeOrganization.id !== activeOrgIdInStore) {
      dispatch(
        setActiveOrgContext({
          organizationId: activeOrganization.id,
          role: memberRole,
        })
      );
    } else if (!isLoading && !user && activeOrgIdInStore) {
      dispatch(setActiveOrgContext({ organizationId: null, role: null }));
    }
  }, [activeOrganization, activeOrgIdInStore, dispatch, isLoading, memberRole, user]);

  return (
    <UserContext.Provider
      value={{
        user,
        activeOrganization,
        organizations,
        memberRole,
        isLoading,
        isError,
        refetchUser: refetch,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export const useUser = () => {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error("useUser must be used within UserProvider");
  }
  return ctx;
};

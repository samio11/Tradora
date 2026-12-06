import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { OrgRole } from "@/lib/constants";

interface AppState {
  activeOrganizationId: string | null;
  memberRole: OrgRole | null;
  aiDrawerOpen: boolean;
}

const initialState: AppState = {
  activeOrganizationId: null,
  memberRole: null,
  aiDrawerOpen: false,
};

const appSlice = createSlice({
  name: "app",
  initialState,
  reducers: {
    setActiveOrgContext(
      state,
      action: PayloadAction<{ organizationId: string | null; role?: OrgRole | null }>
    ) {
      state.activeOrganizationId = action.payload.organizationId;
      if (action.payload.role !== undefined) {
        state.memberRole = action.payload.role;
      }
      if (typeof window !== "undefined") {
        if (action.payload.organizationId) {
          localStorage.setItem("tradora_active_org", action.payload.organizationId);
        } else {
          localStorage.removeItem("tradora_active_org");
        }
      }
    },
    setAiDrawerOpen(state, action: PayloadAction<boolean>) {
      state.aiDrawerOpen = action.payload;
    },
  },
});

export const { setActiveOrgContext, setAiDrawerOpen } = appSlice.actions;
export default appSlice.reducer;

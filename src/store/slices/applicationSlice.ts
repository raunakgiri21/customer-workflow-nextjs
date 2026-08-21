import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import { api } from "@/lib/api";

export type Application = {
  id: number;
  reference: string;
  title: string;
  description: string | null;
  status:
    | "NEW"
    | "WAITING_FOR_INFORMATION"
    | "IN_PROGRESS"
    | "UNDER_REVIEW"
    | "COMPLETED";
  priority: "LOW" | "MEDIUM" | "HIGH";

  customer: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
  };

  assignedTo: {
    id: number;
    name: string;
    email: string;
    role: string;
  } | null;

  _count: {
    workItems: number;
    activities: number;
  };

  createdAt: string;
  updatedAt: string;
};

type ApplicationState = {
  applications: Application[];
  loading: boolean;
  error: string | null;
};

const initialState: ApplicationState = {
  applications: [],
  loading: false,
  error: null,
};

export const fetchApplications = createAsyncThunk(
  "applications/fetchApplications",
  async (params?: {
    search?: string;
    status?: string;
    priority?: string;
    assignedToId?: string;
  }) => {
    const response = await api.get("/applications", {
      params,
    });

    return response.data.applications as Application[];
  },
);

const applicationSlice = createSlice({
  name: "applications",
  initialState,
  reducers: {
    setError: (state, action) => {
      state.error = action.payload;
    },

    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchApplications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchApplications.fulfilled, (state, action) => {
        state.loading = false;
        state.applications = action.payload;
      })
      .addCase(fetchApplications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to load applications";
      });
  },
});

export const { setError, clearError } = applicationSlice.actions;

export default applicationSlice.reducer;

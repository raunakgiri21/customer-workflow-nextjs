/* eslint-disable react-hooks/immutability */
"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { clearUser } from "@/store/slices/authSlice";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  clearError,
  fetchApplications,
  setError,
} from "@/store/slices/applicationSlice";

export default function DashboardPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const user = useAppSelector((state) => state.auth.user);

  const { applications, loading, error } = useAppSelector(
    (state) => state.applications,
  );

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);

  const [customers, setCustomers] = useState<
    {
      id: number;
      firstName: string;
      lastName: string;
    }[]
  >([]);

  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");

  const [newCustomerId, setNewCustomerId] = useState<number | "">("");

  const [newPriority, setNewPriority] = useState<"LOW" | "MEDIUM" | "HIGH">(
    "MEDIUM",
  );

  const [creating, setCreating] = useState(false);

  useEffect(() => {
    dispatch(
      fetchApplications({
        search,
        status,
        priority,
      }),
    );
  }, [dispatch, search, status, priority]);

  useEffect(() => {
    loadCustomers();
  }, []);

  const newCount = applications.filter((app) => app.status === "NEW").length;

  const inProgressCount = applications.filter(
    (app) => app.status === "IN_PROGRESS",
  ).length;

  const completedCount = applications.filter(
    (app) => app.status === "COMPLETED",
  ).length;

  function getApiError(error: unknown): string {
    if (typeof error === "object" && error !== null && "response" in error) {
      const axiosError = error as {
        response?: {
          data?: {
            message?: string;
          };
        };
      };

      return axiosError.response?.data?.message ?? "Request failed";
    }

    return "Request failed";
  }

  async function createApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newCustomerId) {
      return;
    }

    try {
      setCreating(true);

      await api.post("/applications", {
        customerId: newCustomerId,
        title: newTitle,
        description: newDescription || undefined,
        priority: newPriority,
      });

      setNewTitle("");
      setNewDescription("");
      setNewCustomerId("");
      setNewPriority("MEDIUM");
      setShowCreateForm(false);

      await dispatch(
        fetchApplications({
          search,
          status,
          priority,
        }),
      ).unwrap();
      dispatch(clearError());
    } catch (error: unknown) {
      dispatch(setError(getApiError(error)));
    } finally {
      setCreating(false);
    }
  }

  async function loadCustomers() {
    try {
      const response = await api.get<{
        customers: {
          id: number;
          firstName: string;
          lastName: string;
        }[];
      }>("/customers");

      setCustomers(response.data.customers);
    } catch (error: unknown) {
      dispatch(setError(getApiError(error)));
    }
  }

  async function handleLogout() {
    try {
      await api.post("/auth/logout");
    } finally {
      dispatch(clearUser());
      router.replace("/login");
    }
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold">Customer Workflow</h1>

            <p className="text-sm text-gray-500">Application Management</p>
          </div>
          <nav className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="text-sm text-gray-600 hover:text-blue-600"
            >
              Applications
            </Link>

            {(user?.role === "ADMIN" || user?.role === "MANAGER") && (
              <Link
                href="/customers"
                className="text-sm text-gray-600 hover:text-blue-600"
              >
                Customers
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="font-medium">{user?.name}</p>

              <p className="text-sm text-gray-500">{user?.role}</p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded border px-3 py-2 text-sm hover:bg-gray-100"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl p-6">
        <h2 className="text-2xl font-semibold">Dashboard</h2>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={() => setShowCreateForm((current) => !current)}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            {showCreateForm ? "Cancel" : "+ New Application"}
          </button>
        </div>

        {showCreateForm && (
          <form
            onSubmit={createApplication}
            className="mt-4 rounded-lg bg-white p-6 shadow-sm"
          >
            <h3 className="text-lg font-semibold">New Application</h3>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <select
                value={newCustomerId}
                onChange={(event) =>
                  setNewCustomerId(
                    event.target.value ? Number(event.target.value) : "",
                  )
                }
                className="rounded border px-3 py-2"
                required
              >
                <option value="">Select customer</option>

                {customers.map((customer) => (
                  <option
                    key={customer.id}
                    value={customer.id}
                  >
                    {customer.firstName} {customer.lastName}
                  </option>
                ))}
              </select>

              <input
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                placeholder="Application title"
                className="rounded border px-3 py-2"
                required
              />

              <select
                value={newPriority}
                onChange={(event) =>
                  setNewPriority(
                    event.target.value as "LOW" | "MEDIUM" | "HIGH",
                  )
                }
                className="rounded border px-3 py-2"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>

            <textarea
              value={newDescription}
              onChange={(event) => setNewDescription(event.target.value)}
              placeholder="Description"
              rows={4}
              className="mt-4 w-full rounded border px-3 py-2"
            />

            <button
              type="submit"
              disabled={creating}
              className="mt-4 rounded bg-green-600 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Application"}
            </button>
          </form>
        )}

        <div className="mt-6 grid gap-4 md:grid-cols-4">
          <StatCard
            title="Filtered Applications"
            value={applications.length}
          />

          <StatCard
            title="New"
            value={newCount}
          />

          <StatCard
            title="In Progress"
            value={inProgressCount}
          />

          <StatCard
            title="Completed"
            value={completedCount}
          />
        </div>

        <div className="mt-8 rounded-lg bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search applications..."
              className="flex-1 rounded border px-3 py-2"
            />

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded border px-3 py-2"
            >
              <option value="">All statuses</option>
              <option value="NEW">New</option>
              <option value="WAITING_FOR_INFORMATION">
                Waiting for Information
              </option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="COMPLETED">Completed</option>
            </select>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="rounded border px-3 py-2"
            >
              <option value="">All priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
          </div>

          {error && (
            <p className="mt-4 rounded bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading applications...
            </p>
          ) : applications.length === 0 ? (
            <p className="py-10 text-center text-gray-500">
              No applications found.
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-gray-500">
                  <tr>
                    <th className="px-3 py-3">Reference</th>
                    <th className="px-3 py-3">Customer</th>
                    <th className="px-3 py-3">Application</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Priority</th>
                    <th className="px-3 py-3">Assigned To</th>
                  </tr>
                </thead>

                <tbody>
                  {applications.map((application) => (
                    <tr
                      key={application.id}
                      className="border-b hover:bg-gray-50"
                    >
                      <td className="px-3 py-4 font-medium">
                        <Link
                          href={`/applications/${application.id}`}
                          className="text-blue-600 hover:underline"
                        >
                          {application.reference}
                        </Link>
                      </td>

                      <td className="px-3 py-4">
                        {application.customer.firstName}{" "}
                        {application.customer.lastName}
                      </td>

                      <td className="px-3 py-4">{application.title}</td>

                      <td className="px-3 py-4">
                        {formatStatus(application.status)}
                      </td>

                      <td className="px-3 py-4">{application.priority}</td>

                      <td className="px-3 py-4">
                        {application.assignedTo?.name || "Unassigned"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return (
    <div className="rounded-lg bg-white p-5 shadow-sm">
      <p className="text-sm text-gray-500">{title}</p>

      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

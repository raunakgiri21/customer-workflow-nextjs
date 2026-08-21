/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { useAppSelector } from "@/store/hooks";

type ApplicationStatus =
  | "NEW"
  | "WAITING_FOR_INFORMATION"
  | "IN_PROGRESS"
  | "UNDER_REVIEW"
  | "COMPLETED";

type Priority = "LOW" | "MEDIUM" | "HIGH";

type WorkItemStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";

type Application = {
  id: number;
  reference: string;
  title: string;
  description: string | null;
  status: ApplicationStatus;
  priority: Priority;
  version: number;

  customer: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
  };

  assignedTo: {
    id: number;
    name: string;
    email: string;
    role: string;
  } | null;

  workItems: WorkItem[];

  activities: Activity[];

  sync: Sync | null;
};

type WorkItem = {
  id: number;
  title: string;
  description: string | null;
  status: WorkItemStatus;

  assignedTo: {
    id: number;
    name: string;
  } | null;
};

type Activity = {
  id: number;
  description: string;
  createdAt: string;

  performedBy: {
    id: number;
    name: string;
    role: string;
  };
};

type Sync = {
  status: string;
  attempts: number;
  lastError: string | null;
};

type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  teamId: number | null;
};

const nextStatuses: Record<ApplicationStatus, ApplicationStatus[]> = {
  NEW: ["WAITING_FOR_INFORMATION", "IN_PROGRESS"],

  WAITING_FOR_INFORMATION: ["IN_PROGRESS"],

  IN_PROGRESS: ["WAITING_FOR_INFORMATION", "UNDER_REVIEW"],

  UNDER_REVIEW: ["IN_PROGRESS", "COMPLETED"],

  COMPLETED: [],
};

export default function ApplicationDetailsPage() {
  const params = useParams<{ id: string }>();

  const [application, setApplication] = useState<Application | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [assigning, setAssigning] = useState(false);

  const [showWorkForm, setShowWorkForm] = useState(false);

  const [workTitle, setWorkTitle] = useState("");
  const [workDescription, setWorkDescription] = useState("");

  const [workAssignee, setWorkAssignee] = useState<number | null>(null);

  const [creatingWorkItem, setCreatingWorkItem] = useState(false);

  const [syncing, setSyncing] = useState(false);

  const applicationId = params.id;

  const user = useAppSelector((state) => state.auth.user);

  async function loadUsers() {
    if (user?.role !== "ADMIN" && user?.role !== "MANAGER") {
      return;
    }

    try {
      const response = await api.get<{
        users: User[];
      }>("/users");

      console.log(response.data.users);

      setUsers(response.data.users);
    } catch (error: unknown) {
      setError(getApiError(error));
    }
  }

  async function loadApplication() {
    try {
      setLoading(true);
      setError(null);

      const response = await api.get<{
        application: Application;
      }>(`/applications/${applicationId}`);
      setApplication(response.data.application);
      setIsCompleted(response.data.application.status === "COMPLETED");
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && "response" in error) {
        const axiosError = error as {
          response?: {
            data?: {
              message?: string;
            };
          };
        };

        setError(
          axiosError.response?.data?.message ?? "Failed to load application",
        );
      } else {
        setError("Failed to load application");
      }
    } finally {
      setLoading(false);
    }
  }

  async function createWorkItem() {
    if (!application || !workTitle.trim()) {
      return;
    }

    try {
      setCreatingWorkItem(true);
      setError(null);

      await api.post(`/applications/${application.id}/work-items`, {
        title: workTitle.trim(),
        description: workDescription.trim() || undefined,
        assignedToId: workAssignee,
      });

      setWorkTitle("");
      setWorkDescription("");
      setWorkAssignee(null);
      setShowWorkForm(false);

      await loadApplication();
    } catch (error: unknown) {
      setError(getApiError(error));
    } finally {
      setCreatingWorkItem(false);
    }
  }

  useEffect(() => {
    loadApplication();
  }, [applicationId]);

  useEffect(() => {
    if (user?.role === "ADMIN" || user?.role === "MANAGER") {
      loadUsers();
    }
  }, [user?.role]);

  async function updateStatus(status: ApplicationStatus) {
    if (!application) {
      return;
    }

    try {
      await api.patch<{
        application: Application;
      }>(`/applications/${application.id}`, {
        status,
        version: application.version,
      });

      await loadApplication();
    } catch (error: unknown) {
      setError(getApiError(error));
    }
  }

  async function completeWorkItem(workItemId: number) {
    try {
      await api.patch(
        `/applications/${applicationId}/work-items/${workItemId}`,
        {
          status: "COMPLETED",
        },
      );

      await loadApplication();
    } catch (error: unknown) {
      setError(getApiError(error));
    }
  }

  async function assignApplication(assignedToId: number | null) {
    if (!application) {
      return;
    }

    try {
      setAssigning(true);
      setError(null);

      await api.patch(`/applications/${application.id}`, {
        assignedToId,
        version: application.version,
      });

      await loadApplication();
    } catch (error: unknown) {
      setError(getApiError(error));
    } finally {
      setAssigning(false);
    }
  }

  async function syncApplication() {
    if (!application) {
      return;
    }

    try {
      setSyncing(true);
      setError(null);

      await api.post(`/applications/${application.id}/sync`);

      await loadApplication();
    } catch (error: unknown) {
      setError(getApiError(error));

      /*
       * Reload because the sync record may have
       * changed to FAILED even though the API
       * returned an error.
       */
      await loadApplication();
    } finally {
      setSyncing(false);
    }
  }

  if (loading) {
    return <main className="p-8">Loading application...</main>;
  }

  if (error || !application) {
    return (
      <main className="p-8">
        <p className="text-red-600">{error ?? "Application not found"}</p>

        <Link
          href="/dashboard"
          className="mt-4 inline-block text-blue-600"
        >
          ← Back to dashboard
        </Link>
      </main>
    );
  }

  const availableStatuses = nextStatuses[application.status];

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-6xl px-6 py-4">
          <Link
            href="/dashboard"
            className="text-sm text-blue-600 hover:underline"
          >
            ← Applications
          </Link>

          <div className="mt-3 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">{application.reference}</p>

              <h1 className="text-2xl font-semibold">{application.title}</h1>
            </div>

            <div className="text-right">
              <p className="text-sm text-gray-500">Current status</p>

              <p className="font-semibold">
                {formatStatus(application.status)}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 p-6">
        {error && (
          <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Application */}
        <section className="rounded-lg bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Assignment</h2>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-xs uppercase text-gray-500">Assigned To</p>

              <p className="mt-1 font-medium">
                {application.assignedTo?.name ?? "Unassigned"}
              </p>
            </div>

            {!isCompleted &&
              (user?.role === "ADMIN" || user?.role === "MANAGER") && (
                <select
                  value={application.assignedTo?.id ?? ""}
                  disabled={assigning}
                  onChange={(event) => {
                    const value = event.target.value;

                    assignApplication(value ? Number(value) : null);
                  }}
                  className="rounded border px-3 py-2"
                >
                  <option value="">Unassigned</option>

                  {users.map((assignableUser) => (
                    <option
                      key={assignableUser.id}
                      value={assignableUser.id}
                    >
                      {assignableUser.name}
                    </option>
                  ))}
                </select>
              )}
          </div>
        </section>

        {/* Customer */}
        <section className="rounded-lg bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Customer</h2>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Info
              label="Name"
              value={`${application.customer.firstName} ${application.customer.lastName}`}
            />

            <Info
              label="Email"
              value={application.customer.email}
            />

            <Info
              label="Phone"
              value={application.customer.phone ?? "Not provided"}
            />
          </div>
        </section>

        {/* Workflow */}
        <section className="rounded-lg bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Workflow</h2>

          <div className="mt-4 flex flex-wrap gap-2">
            {availableStatuses.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => updateStatus(status)}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
              >
                Move to {formatStatus(status)}
              </button>
            ))}

            {availableStatuses.length === 0 && (
              <p className="text-sm text-gray-500">
                No further workflow transitions are available.
              </p>
            )}
          </div>
        </section>

        {/* Work Items */}
        <section className="rounded-lg bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Work Items</h2>

            {!isCompleted && (
              <button
                type="button"
                onClick={() => setShowWorkForm((current) => !current)}
                className="rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700"
              >
                {showWorkForm ? "Cancel" : "Add Work Item"}
              </button>
            )}
          </div>

          {showWorkForm && (
            <div className="mt-4 rounded border bg-gray-50 p-4">
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Title <span className="text-red-500">*</span>
                  </label>

                  <input
                    value={workTitle}
                    onChange={(event) => setWorkTitle(event.target.value)}
                    placeholder="e.g. Verify customer documents"
                    className="w-full rounded border bg-white px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Description
                  </label>

                  <textarea
                    value={workDescription}
                    onChange={(event) => setWorkDescription(event.target.value)}
                    placeholder="Describe the work..."
                    rows={3}
                    className="w-full rounded border bg-white px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Assign To <span className="text-red-500">*</span>
                  </label>

                  <select
                    value={workAssignee ?? ""}
                    onChange={(event) => {
                      const value = event.target.value;

                      setWorkAssignee(value ? Number(value) : null);
                    }}
                    className="w-full rounded border bg-white px-3 py-2"
                  >
                    <option value="">Select executive</option>

                    {user?.role === "EXECUTIVE" ? (
                      <option value={user.id}>{user.name}</option>
                    ) : (
                      users.map((assignableUser) => (
                        <option
                          key={assignableUser.id}
                          value={assignableUser.id}
                        >
                          {assignableUser.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={
                    creatingWorkItem ||
                    !workTitle.trim() ||
                    workAssignee === null
                  }
                  onClick={createWorkItem}
                  className="rounded bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creatingWorkItem ? "Creating..." : "Create Work Item"}
                </button>
              </div>
            </div>
          )}

          {application.workItems.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">No work items.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {application.workItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded border p-4"
                >
                  <div>
                    <p className="font-medium">{item.title}</p>

                    {item.description && (
                      <p className="mt-1 text-sm text-gray-500">
                        {item.description}
                      </p>
                    )}

                    <p className="mt-1 text-xs text-gray-500">
                      Assigned to: {item.assignedTo?.name ?? "Unassigned"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm">{formatStatus(item.status)}</span>

                    {item.status !== "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => completeWorkItem(item.id)}
                        className="rounded bg-green-600 px-3 py-1 text-sm text-white hover:bg-green-700"
                      >
                        Complete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Activity */}
        <section className="rounded-lg bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Activity History</h2>

          <div className="mt-4 space-y-4">
            {application.activities.map((activity) => (
              <div
                key={activity.id}
                className="border-l-2 border-gray-200 pl-4"
              >
                <p className="text-sm">{activity.description}</p>

                <p className="mt-1 text-xs text-gray-500">
                  {activity.performedBy.name} · {formatDate(activity.createdAt)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* External Sync */}
        <section className="rounded-lg bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">External Synchronization</h2>

            {isCompleted && application.sync?.status !== "SYNCED" && (
              <button
                type="button"
                disabled={syncing}
                onClick={syncApplication}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {syncing
                  ? "Syncing..."
                  : application.sync?.status === "FAILED"
                    ? "Retry Sync"
                    : "Sync Application"}
              </button>
            )}
          </div>

          <div className="mt-4">
            <p className="text-sm">
              Status:{" "}
              <strong>{application.sync?.status ?? "Not synchronized"}</strong>
            </p>

            {application.sync && (
              <p className="mt-1 text-sm text-gray-500">
                Attempts: {application.sync.attempts}
              </p>
            )}

            {application.sync?.lastError && (
              <p className="mt-2 text-sm text-red-600">
                {application.sync.lastError}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase text-gray-500">{label}</p>

      <p className="mt-1 font-medium">{value}</p>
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

function formatDate(date: string) {
  return new Date(date).toLocaleString();
}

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

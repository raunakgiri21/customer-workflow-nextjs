/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { FormEvent, useEffect, useState } from "react";

import { api } from "@/lib/api";

type Customer = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  _count: {
    applications: number;
  };
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);

  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadCustomers() {
    try {
      setLoading(true);
      setError(null);

      const response = await api.get<{
        customers: Customer[];
      }>("/customers", {
        params: {
          search: search || undefined,
        },
      });

      setCustomers(response.data.customers);
    } catch (error: unknown) {
      setError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, [search]);

  async function createCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setCreating(true);
      setError(null);

      await api.post("/customers", {
        firstName,
        lastName,
        email,
        phone: phone || undefined,
      });

      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");

      setShowForm(false);

      await loadCustomers();
    } catch (error: unknown) {
      setError(getApiError(error));
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold">Customers</h1>

            <p className="text-sm text-gray-500">Manage customer information</p>
          </div>

          <button
            type="button"
            onClick={() => setShowForm((current) => !current)}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            {showForm ? "Cancel" : "Add Customer"}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl p-6">
        {error && (
          <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={createCustomer}
            className="mb-6 rounded-lg bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-semibold">New Customer</h2>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <input
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                placeholder="First name"
                className="rounded border px-3 py-2"
                required
              />

              <input
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                placeholder="Last name"
                className="rounded border px-3 py-2"
                required
              />

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email"
                className="rounded border px-3 py-2"
                required
              />

              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Phone"
                className="rounded border px-3 py-2"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="mt-4 rounded bg-green-600 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Customer"}
            </button>
          </form>
        )}

        <div className="rounded-lg bg-white p-6 shadow-sm">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email..."
            className="w-full rounded border px-3 py-2"
          />

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading customers...
            </p>
          ) : customers.length === 0 ? (
            <p className="py-10 text-center text-gray-500">
              No customers found.
            </p>
          ) : (
            <div className="mt-6 divide-y">
              {customers.map((customer) => (
                <div
                  key={customer.id}
                  className="flex items-center justify-between py-4"
                >
                  <div>
                    <p className="font-medium">
                      {customer.firstName} {customer.lastName}
                    </p>

                    <p className="text-sm text-gray-500">{customer.email}</p>

                    {customer.phone && (
                      <p className="text-sm text-gray-500">{customer.phone}</p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {customer._count.applications}
                    </p>

                    <p className="text-xs text-gray-500">Applications</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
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

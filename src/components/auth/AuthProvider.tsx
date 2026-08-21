"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { api } from "@/lib/api";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { clearUser, setUser, setLoading } from "@/store/slices/authSlice";

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const user = useAppSelector((state) => state.auth.user);

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await api.get<{
          user: {
            id: number;
            name: string;
            email: string;
            role: "ADMIN" | "MANAGER" | "EXECUTIVE";
            teamId: number | null;
          };
        }>("/auth/me");

        dispatch(setUser(response.data.user));
      } catch {
        dispatch(clearUser());
      } finally {
        dispatch(setLoading(false));
      }
    }

    /*
     * Only try to restore the session when
     * Redux doesn't already have the user.
     */
    if (!user) {
      loadUser();
    } else {
      dispatch(setLoading(false));
    }
  }, [dispatch, user]);

  useEffect(() => {
    async function handleAuthExpired() {
      try {
        await api.post("/auth/logout");
      } finally {
        dispatch(clearUser());
        router.replace("/login");
      }
    }

    window.addEventListener("auth:expired", handleAuthExpired);

    return () => {
      window.removeEventListener("auth:expired", handleAuthExpired);
    };
  }, [dispatch, router]);

  return children;
}

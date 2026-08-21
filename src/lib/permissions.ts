import type { UserRole } from "@/generated/prisma";

export function isAdminOrManager(role: UserRole) {
  return role === "ADMIN" || role === "MANAGER";
}

export function canManageAssignment(role: UserRole) {
  return role === "ADMIN" || role === "MANAGER";
}

export function canManageUsers(role: UserRole) {
  return role === "ADMIN";
}

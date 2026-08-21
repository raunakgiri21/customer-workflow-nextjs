import type { ApplicationStatus } from "@/generated/prisma";

const allowedTransitions: Record<ApplicationStatus, ApplicationStatus[]> = {
  NEW: ["WAITING_FOR_INFORMATION", "IN_PROGRESS"],

  WAITING_FOR_INFORMATION: ["IN_PROGRESS"],

  IN_PROGRESS: ["WAITING_FOR_INFORMATION", "UNDER_REVIEW"],

  UNDER_REVIEW: ["IN_PROGRESS", "COMPLETED"],

  COMPLETED: [],
};

export function canTransition(
  currentStatus: ApplicationStatus,
  nextStatus: ApplicationStatus,
) {
  return allowedTransitions[currentStatus].includes(nextStatus);
}

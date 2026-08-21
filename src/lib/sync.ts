import axios from "axios";

import { prisma } from "@/lib/prisma";

type SyncResult = {
  success: boolean;
  externalId?: string;
  error?: string;
};

export async function syncApplication(
  applicationId: number,
  performedById: number,
): Promise<SyncResult> {
  const application = await prisma.application.findUnique({
    where: {
      id: applicationId,
    },
  });

  if (!application) {
    return {
      success: false,
      error: "Application not found",
    };
  }

  /*
   * Only completed applications should
   * be synchronized.
   */
  if (application.status !== "COMPLETED") {
    return {
      success: false,
      error: "Only completed applications can be synchronized",
    };
  }

  /*
   * Find or create the sync record.
   */
  let sync = await prisma.sync.findUnique({
    where: {
      applicationId,
    },
  });

  /*
   * Idempotency:
   *
   * If already synchronized, don't send the
   * same application to the external system again.
   */
  if (sync?.status === "SYNCED") {
    return {
      success: true,
      externalId: sync.externalId ?? undefined,
    };
  }

  if (!sync) {
    sync = await prisma.sync.create({
      data: {
        applicationId,
        status: "PENDING",
      },
    });
  }

  await prisma.sync.update({
    where: {
      id: sync.id,
    },
    data: {
      status: "PENDING",
      attempts: {
        increment: 1,
      },
      lastAttemptAt: new Date(),
      lastError: null,
    },
  });

  try {
    const response = await axios.post(
      "http://localhost:3000/api/mock-external/applications",
      //replace with http://localhost:3000/api/mock-external/applications?fail=true for fail test
      {
        applicationId: application.id,
        reference: application.reference,
        title: application.title,
        customerId: application.customerId,
      },
      {
        timeout: 5000,
      },
    );

    const externalId = response.data.externalId;

    await prisma.sync.update({
      where: {
        id: sync.id,
      },
      data: {
        status: "SYNCED",
        externalId,
        lastError: null,
      },
    });

    await prisma.activity.create({
      data: {
        applicationId,
        performedById: performedById,
        type: "SYNC_COMPLETED",
        description: `Application synchronized with external system as ${externalId}`,
      },
    });

    return {
      success: true,
      externalId,
    };
  } catch (error: unknown) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : "External synchronization failed";

    await prisma.sync.update({
      where: {
        id: sync.id,
      },
      data: {
        status: "FAILED",
        lastError: message,
      },
    });

    await prisma.activity.create({
      data: {
        applicationId,
        performedById: performedById,
        type: "SYNC_FAILED",
        description: `External synchronization failed: ${message}`,
      },
    });

    return {
      success: false,
      error: message,
    };
  }
}

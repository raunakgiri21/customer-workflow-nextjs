import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { syncApplication } from "@/lib/sync";

type Params = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const applicationId = Number(id);

    if (Number.isNaN(applicationId)) {
      return NextResponse.json(
        {
          message: "Invalid application ID",
        },
        { status: 400 },
      );
    }

    const application = await prisma.application.findUnique({
      where: {
        id: applicationId,
      },
    });

    if (!application) {
      return NextResponse.json(
        {
          message: "Application not found",
        },
        { status: 404 },
      );
    }
    if (user.role === "EXECUTIVE" && application.assignedToId !== user.id) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }
    if (user.role === "MANAGER") {
      if (!application.assignedToId) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }

      const assignedUser = await prisma.user.findUnique({
        where: {
          id: application.assignedToId,
        },
        select: {
          teamId: true,
        },
      });

      if (assignedUser?.teamId !== user.teamId) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }
    }

    if (application.status !== "COMPLETED") {
      return NextResponse.json(
        {
          message: "Only completed applications can be synchronized",
        },
        { status: 400 },
      );
    }

    const result = await syncApplication(applicationId, user.id);

    if (!result.success) {
      return NextResponse.json(
        {
          message: result.error ?? "Synchronization failed",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      message: "Application synchronized successfully",
      externalId: result.externalId,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        message: "Failed to synchronize application",
      },
      { status: 500 },
    );
  }
}

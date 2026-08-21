import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const updateSchema = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]),
});

type Params = {
  params: Promise<{
    id: string;
    workItemId: string;
  }>;
};

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { workItemId } = await params;

    const workItemIdNumber = Number(workItemId);

    const workItem = await prisma.workItem.findUnique({
      where: {
        id: workItemIdNumber,
      },
      include: {
        application: true,
      },
    });

    if (!workItem) {
      return NextResponse.json(
        { message: "Work item not found" },
        { status: 404 },
      );
    }

    if (workItem.application?.status === "COMPLETED") {
      return NextResponse.json(
        {
          message: "Cannot modify work items on a completed application",
        },
        { status: 400 },
      );
    }

    if (user.role === "MANAGER") {
      if (!workItem.application.assignedToId) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }

      const assignedUser = await prisma.user.findUnique({
        where: {
          id: workItem.application.assignedToId,
        },
        select: {
          teamId: true,
        },
      });

      if (assignedUser?.teamId !== user.teamId) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }
    }

if (user.role === "EXECUTIVE" && workItem.assignedToId !== user.id) {
  return NextResponse.json({ message: "Forbidden" }, { status: 403 });
}

    const body = await request.json();

    const result = updateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json({ message: "Invalid status" }, { status: 400 });
    }

    const updated = await prisma.workItem.update({
      where: {
        id: workItemIdNumber,
      },
      data: {
        status: result.data.status,
        completedAt: result.data.status === "COMPLETED" ? new Date() : null,
      },
    });

    if (result.data.status === "COMPLETED" && workItem.status !== "COMPLETED") {
      await prisma.activity.create({
        data: {
          applicationId: workItem.applicationId,
          performedById: user.id,
          type: "WORK_ITEM_COMPLETED",
          description: `Work item "${workItem.title}" was completed`,
        },
      });
    }

    return NextResponse.json({
      workItem: updated,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Failed to update work item" },
      { status: 500 },
    );
  }
}

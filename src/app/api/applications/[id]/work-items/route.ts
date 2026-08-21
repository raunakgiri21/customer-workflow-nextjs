import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const createWorkItemSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  assignedToId: z.number().int().positive(),
});

type Params = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const applicationId = Number(id);

    if (Number.isNaN(applicationId)) {
      return NextResponse.json(
        { message: "Invalid application ID" },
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
        { message: "Application not found" },
        { status: 404 },
      );
    }

    if (application.status === "COMPLETED") {
      return NextResponse.json(
        {
          message: "Cannot modify work items on a completed application",
        },
        { status: 400 },
      );
    }

    /*
     * Executive can only manage work items
     * on their own applications.
     */
    if (user.role === "EXECUTIVE" && application.assignedToId !== user.id) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();

    const result = createWorkItemSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { message: "Invalid work item data" },
        { status: 400 },
      );
    }

    const { title, description, assignedToId } = result.data;

    /*
     * If an assignee is provided, make sure
     * the user actually exists and is an executive.
     */
    if (assignedToId !== null) {
      const assignedUser = await prisma.user.findUnique({
        where: {
          id: assignedToId,
        },
        select: {
          id: true,
          role: true,
          teamId: true,
        },
      });

      if (!assignedUser) {
        return NextResponse.json(
          { message: "Assigned user not found" },
          { status: 404 },
        );
      }

      if (assignedUser.role !== "EXECUTIVE") {
        return NextResponse.json(
          {
            message: "Work items can only be assigned to executives",
          },
          { status: 400 },
        );
      }

      if (user.role === "EXECUTIVE" && assignedToId !== user.id) {
        return NextResponse.json(
          {
            message: "Executives can only assign work items to themselves",
          },
          { status: 403 },
        );
      }

      /*
       * Manager can only assign to executives
       * within their team.
       */
      if (user.role === "MANAGER" && assignedUser.teamId !== user.teamId) {
        return NextResponse.json(
          {
            message: "You can only assign work to users in your team",
          },
          { status: 403 },
        );
      }
    }

    const workItem = await prisma.workItem.create({
      data: {
        applicationId,
        title,
        description,
        assignedToId,
      },
      include: {
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    await prisma.activity.create({
      data: {
        applicationId,
        performedById: user.id,
        type: "WORK_ITEM_CREATED",
        description: `Work item "${title}" was created`,
      },
    });

    return NextResponse.json({ workItem }, { status: 201 });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Failed to create work item" },
      { status: 500 },
    );
  }
}

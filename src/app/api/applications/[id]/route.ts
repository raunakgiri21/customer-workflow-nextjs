/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { canTransition } from "@/lib/workflow";

const updateSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),

  status: z
    .enum([
      "NEW",
      "WAITING_FOR_INFORMATION",
      "IN_PROGRESS",
      "UNDER_REVIEW",
      "COMPLETED",
    ])
    .optional(),

  assignedToId: z.number().int().positive().nullable().optional(),

  version: z.number().int().positive(),
});

type Params = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(request: NextRequest, { params }: Params) {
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
      include: {
        customer: true,

        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },

        workItems: {
          include: {
            assignedTo: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },

        activities: {
          include: {
            performedBy: {
              select: {
                id: true,
                name: true,
                role: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },

        sync: true,
      },
    });

    if (!application) {
      return NextResponse.json(
        { message: "Application not found" },
        { status: 404 },
      );
    }

    // Executive can only access assigned applications.
    if (user.role === "EXECUTIVE") {
      const isApplicationOwner = application.assignedToId === user.id;

      const hasAssignedWorkItem = application.workItems.some(
        (item) => item.assignedToId === user.id,
      );

      if (!isApplicationOwner && !hasAssignedWorkItem) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }
    }

    // Manager can only access applications
    // assigned to their team.
    if (user.role === "MANAGER") {
      if (application.assignedTo && application.assignedTo.id) {
        const assignedUser = await prisma.user.findUnique({
          where: {
            id: application.assignedTo.id,
          },
          select: {
            teamId: true,
          },
        });

        if (assignedUser?.teamId !== user.teamId) {
          return NextResponse.json({ message: "Forbidden" }, { status: 403 });
        }
      }
    }

    return NextResponse.json({
      application,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Failed to fetch application" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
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

    const body = await request.json();

    const result = updateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          message: "Invalid application data",
        },
        { status: 400 },
      );
    }

    const data = result.data;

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
          message: "Completed applications are immutable",
        },
        { status: 400 },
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

    /*
     * Optimistic concurrency check.
     */
    if (application.version !== data.version) {
      return NextResponse.json(
        {
          message:
            "Application was modified by another user. Please refresh and try again.",
        },
        { status: 409 },
      );
    }

    /*
     * Assignment authorization.
     */
    if (data.assignedToId !== undefined && user.role === "EXECUTIVE") {
      return NextResponse.json(
        {
          message: "You are not allowed to assign applications",
        },
        { status: 403 },
      );
    }

    if (data.assignedToId !== undefined && data.assignedToId !== null) {
      const assignedUser = await prisma.user.findUnique({
        where: {
          id: data.assignedToId,
        },
        select: {
          id: true,
          role: true,
          teamId: true,
        },
      });

      if (!assignedUser) {
        return NextResponse.json(
          {
            message: "Assigned user not found",
          },
          { status: 404 },
        );
      }

      if (assignedUser.role !== "EXECUTIVE") {
        return NextResponse.json(
          {
            message: "Applications can only be assigned to executives",
          },
          { status: 400 },
        );
      }

      if (user.role === "MANAGER" && assignedUser.teamId !== user.teamId) {
        return NextResponse.json(
          {
            message: "You can only assign applications to users in your team",
          },
          { status: 403 },
        );
      }
    }

    /*
     * Validate status transition.
     */
    if (data.status && data.status !== application.status) {
      if (!canTransition(application.status, data.status)) {
        return NextResponse.json(
          {
            message: `Cannot move application from ${application.status} to ${data.status}`,
          },
          { status: 400 },
        );
      }
    }

    const activities: {
      type:
        | "STATUS_CHANGED"
        | "APPLICATION_ASSIGNED"
        | "APPLICATION_REASSIGNED";

      description: string;
    }[] = [];

    if (data.status && data.status !== application.status) {
      activities.push({
        type: "STATUS_CHANGED",
        description: `Status changed from ${application.status} to ${data.status}`,
      });
    }

    if (
      data.assignedToId !== undefined &&
      data.assignedToId !== application.assignedToId
    ) {
      activities.push({
        type: application.assignedToId
          ? "APPLICATION_REASSIGNED"
          : "APPLICATION_ASSIGNED",

        description: data.assignedToId
          ? "Application was reassigned"
          : "Application was unassigned",
      });
    }

    const updatedApplication = await prisma.$transaction(async (tx) => {
      const updated = await tx.application.updateMany({
        where: {
          id: applicationId,
          version: data.version,
        },
        data: {
          ...(data.title !== undefined && {
            title: data.title,
          }),

          ...(data.description !== undefined && {
            description: data.description,
          }),

          ...(data.priority !== undefined && {
            priority: data.priority,
          }),

          ...(data.status !== undefined && {
            status: data.status,
          }),

          ...(data.assignedToId !== undefined && {
            assignedToId: data.assignedToId,
          }),

          version: {
            increment: 1,
          },
        },
      });

      if (updated.count === 0) {
        throw new Error("CONCURRENT_UPDATE");
      }

      if (activities.length) {
        await tx.activity.createMany({
          data: activities.map((activity) => ({
            applicationId,
            performedById: user.id,
            type: activity.type,
            description: activity.description,
          })),
        });
      }

      return tx.application.findUnique({
        where: {
          id: applicationId,
        },

        include: {
          customer: true,

          assignedTo: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },

          workItems: {
            include: {
              assignedTo: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },

            orderBy: {
              createdAt: "desc",
            },
          },

          activities: {
            include: {
              performedBy: {
                select: {
                  id: true,
                  name: true,
                  role: true,
                },
              },
            },

            orderBy: {
              createdAt: "desc",
            },
          },

          sync: true,
        },
      });
    });

    return NextResponse.json({
      application: updatedApplication,
    });
  } catch (error: any) {
    if (error.message === "CONCURRENT_UPDATE") {
      return NextResponse.json(
        {
          message:
            "Application was modified by another user. Please refresh and try again.",
        },
        { status: 409 },
      );
    }

    console.error(error);

    return NextResponse.json(
      {
        message: "Failed to update application",
      },
      { status: 500 },
    );
  }
}

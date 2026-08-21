/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const createApplicationSchema = z.object({
  customerId: z.number().int().positive(),
  title: z.string().min(1),
  description: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  assignedToId: z.number().int().positive().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = request.nextUrl.searchParams;

    const search = params.get("search")?.trim();
    const status = params.get("status");
    const priority = params.get("priority");
    const assignedToId = params.get("assignedToId");

    const where: any = {};

    // Executive sees only their assigned applications and applications with assinged work items.
    if (user.role === "EXECUTIVE") {
      where.AND = [
        {
          OR: [
            {
              assignedToId: user.id,
            },
            {
              workItems: {
                some: {
                  assignedToId: user.id,
                },
              },
            },
          ],
        },
      ];
    }

    // Manager sees applications assigned to their team.
    if (user.role === "MANAGER" && user.teamId !== null) {
      where.assignedTo = {
        teamId: user.teamId,
      };
    }

    if (status) {
      where.status = status;
    }

    if (priority) {
      where.priority = priority;
    }
    if (assignedToId && user.role !== "EXECUTIVE") {
      where.assignedToId = Number(assignedToId);
    }

    if (search) {
      const searchConditions = {
        OR: [
          {
            reference: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
          {
            title: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
          {
            customer: {
              firstName: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          },
          {
            customer: {
              lastName: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          },
        ],
      };

      if (where.AND) {
        where.AND.push(searchConditions);
      } else {
        where.AND = [searchConditions];
      }
    }

    const applications = await prisma.application.findMany({
      where,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        _count: {
          select: {
            workItems: true,
            activities: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    return NextResponse.json({
      applications,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Failed to fetch applications" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const result = createApplicationSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          message: "Invalid application data",
        },
        { status: 400 },
      );
    }

    const { customerId, title, description, priority, assignedToId } =
      result.data;

    if (assignedToId !== undefined && user.role === "EXECUTIVE") {
      return NextResponse.json(
        {
          message: "You are not allowed to assign applications",
        },
        { status: 403 },
      );
    }

    if (assignedToId) {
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

    const reference = `APP-${Date.now()}`;

    const application = await prisma.application.create({
      data: {
        reference,
        customerId,
        title,
        description,
        priority,
        assignedToId,
      },
      include: {
        customer: true,
        assignedTo: true,
      },
    });

    await prisma.activity.create({
      data: {
        applicationId: application.id,
        performedById: user.id,
        type: "APPLICATION_CREATED",
        description: `Application ${reference} was created`,
      },
    });

    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Failed to create application" },
      { status: 500 },
    );
  }
}

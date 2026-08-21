import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (currentUser.role !== "ADMIN" && currentUser.role !== "MANAGER") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const users = await prisma.user.findMany({
      where: {
        role: "EXECUTIVE",

        ...(currentUser.role === "MANAGER"
          ? {
              teamId: currentUser.teamId,
            }
          : {}),
      },

      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        teamId: true,
      },

      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json({
      users,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Failed to fetch users" },
      { status: 500 },
    );
  }
}

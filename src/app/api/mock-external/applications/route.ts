import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    /*
     * Simulate external system latency.
     */
    await new Promise((resolve) => setTimeout(resolve, 500));

    /*
     * Send ?fail=true to simulate
     * external system failure.
     */
    const shouldFail = request.nextUrl.searchParams.get("fail") === "true";

    if (shouldFail) {
      return NextResponse.json(
        {
          message: "External system is temporarily unavailable",
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      success: true,
      externalId: `EXT-${body.applicationId}`,
      message: "Application synchronized successfully",
    });
  } catch {
    return NextResponse.json(
      {
        message: "Invalid external request",
      },
      { status: 400 },
    );
  }
}

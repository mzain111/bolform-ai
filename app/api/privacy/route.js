import { NextResponse } from "next/server";
import { getServerSession, getSessionCookieOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { privacyDeleteSchema } from "@/lib/validators";
import FormSubmission from "@/models/FormSubmission";
import User from "@/models/User";

export async function DELETE(request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = privacyDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid deletion scope. Use 'history' or 'account'." },
      { status: 400 }
    );
  }

  try {
    await connectDB();

    if (parsed.data.scope === "history") {
      const result = await FormSubmission.deleteMany({
        userId: session.userId,
      });
      return NextResponse.json(
        {
          ok: true,
          deletedFormsCount: result?.deletedCount ?? 0,
        },
        { status: 200 }
      );
    }

    await FormSubmission.deleteMany({ userId: session.userId });
    await User.findByIdAndDelete(session.userId);

    const response = NextResponse.json(
      { ok: true, accountDeleted: true },
      { status: 200 }
    );
    const cookieOpts = getSessionCookieOptions(0);
    response.cookies.set(cookieOpts.name, "", {
      ...cookieOpts,
      expires: new Date(0),
    });
    return response;
  } catch (error) {
    console.error("DELETE /api/privacy error:", error);
    return NextResponse.json(
      { error: "Unable to complete privacy deletion request." },
      { status: 500 }
    );
  }
}

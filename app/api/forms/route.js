import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { formSubmissionCreateSchema } from "@/lib/validators";
import FormSubmission from "@/models/FormSubmission";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim();
  const sourceType = (searchParams.get("sourceType") || "all").trim();

  const query = { userId: session.userId };
  if (
    sourceType &&
    sourceType !== "all" &&
    ["template", "scanned", "custom"].includes(sourceType)
  ) {
    query.sourceType = sourceType;
  }

  if (search) {
    query.title = new RegExp(escapeRegex(search), "i");
  }

  try {
    await connectDB();
    const forms = await FormSubmission.find(query)
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ forms }, { status: 200 });
  } catch (error) {
    console.error("GET /api/forms error:", error);
    return NextResponse.json(
      { error: "Failed to load saved forms." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = formSubmissionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid form submission.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    await connectDB();

    const submission = await FormSubmission.create({
      userId: session.userId,
      title: data.title,
      titleUrdu: data.titleUrdu,
      templateId: data.templateId,
      sourceType: data.sourceType,
      fields: data.fields,
      values: data.values,
      status: data.status,
      aiMetadata: data.aiMetadata ?? null,
      completionTimeSeconds:
        typeof data.completionTimeSeconds === "number"
          ? Math.round(data.completionTimeSeconds)
          : null,
    });

    return NextResponse.json({ form: submission.toObject() }, { status: 201 });
  } catch (error) {
    console.error("POST /api/forms error:", error);
    return NextResponse.json(
      { error: "Failed to save form submission." },
      { status: 500 }
    );
  }
}

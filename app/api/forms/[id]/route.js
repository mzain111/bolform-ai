import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { formSubmissionUpdateSchema } from "@/lib/validators";
import FormSubmission from "@/models/FormSubmission";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid form ID." }, { status: 400 });
  }

  try {
    await connectDB();
    const form = await FormSubmission.findOne({
      _id: id,
      userId: session.userId,
    }).lean();

    if (!form) {
      return NextResponse.json({ error: "Form submission not found." }, { status: 404 });
    }

    return NextResponse.json({ form }, { status: 200 });
  } catch (error) {
    console.error("GET /api/forms/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch form submission." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid form ID." }, { status: 400 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = formSubmissionUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid form update payload.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const updated = await FormSubmission.findOneAndUpdate(
      { _id: id, userId: session.userId },
      { $set: { ...parsed.data, updatedAt: new Date() } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Form submission not found." }, { status: 404 });
    }

    return NextResponse.json({ form: updated }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/forms/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update form submission." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, context) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid form ID." }, { status: 400 });
  }

  try {
    await connectDB();
    const deleted = await FormSubmission.findOneAndDelete({
      _id: id,
      userId: session.userId,
    }).lean();

    if (!deleted) {
      return NextResponse.json({ error: "Form submission not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/forms/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete form submission." },
      { status: 500 }
    );
  }
}

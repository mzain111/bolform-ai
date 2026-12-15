import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { extractFormFieldsFromImage, GeminiAIError } from "@/lib/gemini";
import { extractFormRequestSchema } from "@/lib/validators";

export const maxDuration = 60;

const MAX_REQUEST_BYTES = 4_500_000;

export async function POST(request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "Image payload is too large (max 4MB). Please upload a smaller image." },
      { status: 400 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = extractFormRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid form image payload.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { imageBase64, mimeType } = parsed.data;

  try {
    const extracted = await extractFormFieldsFromImage(imageBase64, mimeType);
    return NextResponse.json(extracted, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiAIError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error("POST /api/ai/extract-form error:", error);
    return NextResponse.json(
      {
        error:
          error?.message || "Unable to extract fields from this form right now.",
      },
      { status: error?.status || 500 }
    );
  }
}

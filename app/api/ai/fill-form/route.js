import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { fillFormFromVoice, GeminiAIError } from "@/lib/gemini";
import { fillFormRequestSchema } from "@/lib/validators";

export const maxDuration = 60;

const MAX_REQUEST_BYTES = 8_000_000;

export async function POST(request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "Audio payload is too large. Please keep voice clips under 60 seconds." },
      { status: 400 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = fillFormRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid voice fill request.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const result = await fillFormFromVoice(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiAIError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error("POST /api/ai/fill-form error:", error);
    return NextResponse.json(
      { error: "Unable to process voice input right now. Please try again." },
      { status: 500 }
    );
  }
}

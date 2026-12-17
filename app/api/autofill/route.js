import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { autofillFormWithGemini, GeminiAIError } from "@/lib/gemini";
import { autofillRequestSchema } from "@/lib/validators";

export const maxDuration = 60;

const MAX_REQUEST_BYTES = 8_500_000;

export async function POST(request) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in again." },
        { status: 401 }
      );
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        {
          error:
            "Payload is too large. Please upload a smaller image or shorter voice clip.",
        },
        { status: 400 }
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

    const parsed = autofillRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid autofill request.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await autofillFormWithGemini(parsed.data);
    return NextResponse.json(
      {
        updatedFields: result.updatedFields,
        fieldConfidence: result.fieldConfidence,
        detectedLanguage: result.detectedLanguage,
        validationIssues: result.validationIssues,
        missingRequiredFields: result.missingRequiredFields,
        confirmationMessage: result.confirmationMessage,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof GeminiAIError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error("POST /api/autofill error:", error);
    return NextResponse.json(
      {
        error:
          error?.message ||
          "Unexpected server error while processing autofill request.",
      },
      { status: error?.status || 500 }
    );
  }
}

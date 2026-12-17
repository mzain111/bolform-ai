import mongoose from "mongoose";

const formFieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    labelRomanUrdu: { type: String, default: "", trim: true },
    labelUrdu: { type: String, default: "", trim: true },
    placeholder: { type: String, default: "", trim: true },
    type: {
      type: String,
      enum: [
        "text",
        "number",
        "date",
        "email",
        "tel",
        "textarea",
        "select",
        "checkbox",
      ],
      default: "text",
    },
    section: { type: String, default: "", trim: true },
    required: { type: Boolean, default: false },
    options: { type: [String], default: [] },
  },
  { _id: false }
);

const formSubmissionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    titleUrdu: {
      type: String,
      default: "",
      trim: true,
    },
    templateId: {
      type: String,
      default: "custom",
      trim: true,
    },
    sourceType: {
      type: String,
      enum: ["template", "scanned", "custom"],
      default: "template",
    },
    fields: {
      type: [formFieldSchema],
      required: true,
      default: [],
    },
    values: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ["completed", "draft"],
      default: "completed",
    },
    aiMetadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    completionTimeSeconds: {
      type: Number,
      default: null,
      min: 0,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

formSubmissionSchema.index({ userId: 1, createdAt: -1 });

const FormSubmission =
  mongoose.models.FormSubmission ||
  mongoose.model("FormSubmission", formSubmissionSchema);

export default FormSubmission;

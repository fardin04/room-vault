import { z } from "zod";

// Shared by the register form and the server. The server re-checks every rule.
export const STUDENT_DOMAIN = "student.presidency.edu.bd";
export const STAFF_DOMAIN = "pu.edu.bd";

export const SELF_REGISTER_ROLES = { [STUDENT_DOMAIN]: ["student", "club_rep"], [STAFF_DOMAIN]: ["teacher"] } as const;
export type SelfRole = "student" | "club_rep" | "teacher";

export const CLUB_POSITIONS = [
  "president",
  "vice_president",
  "general_secretary",
  "joint_secretary",
  "organizing_secretary",
  "treasurer",
  "executive_member",
] as const;

export const emailDomain = (email: string) => email.trim().toLowerCase().split("@")[1] ?? "";

/** Roles a given email may self-register as; empty for any non-PU address. */
export function rolesForEmail(email: string): readonly SelfRole[] {
  const d = emailDomain(email);
  return d === STUDENT_DOMAIN || d === STAFF_DOMAIN ? SELF_REGISTER_ROLES[d] : [];
}

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));
// NIST 800-63B: length only, no composition rules. Breach check happens on the server.
const password = z.string().min(10, "Use at least 10 characters").max(128, "Use at most 128 characters");
const otp = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(100),
    email,
    role: z.enum(["student", "club_rep", "teacher"]),
    department: z.string().trim().min(2, "Enter your department").max(60),
    universityId: z.string().trim().min(3, "Enter your university ID").max(30).regex(/^[A-Za-z0-9-]+$/, "Letters, digits and dashes only"),
    phone: z
      .string()
      .trim()
      .max(20)
      .regex(/^(\+?\d[\d -]{6,18})?$/, "Enter a valid phone number")
      .optional()
      .transform((v) => v || undefined),
    clubId: z.uuid().optional(),
    clubPosition: z.enum(CLUB_POSITIONS).optional(),
    designation: z.string().trim().max(60).optional().transform((v) => v || undefined),
    isClubModerator: z.boolean().default(false),
    password,
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!rolesForEmail(v.email).length) ctx.addIssue({ code: "custom", path: ["email"], message: "Use your PU email address" });
    else if (!rolesForEmail(v.email).includes(v.role))
      ctx.addIssue({ code: "custom", path: ["role"], message: "This role is not available for your email address" });
    if (v.password !== v.confirmPassword) ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match" });
    if (v.role === "club_rep" && (!v.clubId || !v.clubPosition))
      ctx.addIssue({ code: "custom", path: ["clubId"], message: "Choose your club and position" });
    if (v.role === "teacher" && v.isClubModerator && !v.clubId)
      ctx.addIssue({ code: "custom", path: ["clubId"], message: "Choose the club you moderate" });
  });

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(128) });
export const otpSchema = z.object({ email, otp });
export const emailOnlySchema = z.object({ email });
export const totpSchema = z.object({
  code: z.string().trim().regex(/^(\d{6}|[A-Za-z0-9-]{8,20})$/, "Enter the 6-digit code or a backup code"),
});
export const resetSchema = z
  .object({ email, otp, password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });
export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password").max(128), password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });
export const passwordOnlySchema = z.object({ password: z.string().min(1, "Enter your password").max(128) });

export type FieldErrors = Partial<Record<string, string>>;
/** Flatten Zod issues to { field: firstMessage } for inline form errors. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const i of error.issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

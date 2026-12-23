import { z } from "zod";
const parsed = z
  .object({
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    JWT_SECRET: z.string().min(32),
    TRUST_LOCAL_PROXY: z.enum(["true", "false"]).default("false"),
    PORT: z.coerce.number().int().positive().max(65535).default(4000),
    ORIGIN: z
      .url()
      .refine(
        (x) =>
          URL.canParse(x) &&
          ["http:", "https:"].includes(new URL(x).protocol) &&
          new URL(x).origin === x &&
          (process.env.NODE_ENV !== "production" || x.startsWith("https://")),
      ),
  })
  .safeParse(process.env);
if (!parsed.success)
  throw Error(
    "Invalid configuration: " +
      parsed.error.issues.map((i) => i.path.join(".")).join(", "),
  );
export const config = parsed.data;

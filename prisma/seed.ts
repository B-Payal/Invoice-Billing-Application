import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { z } from "zod";

const SALT_ROUNDS = 12;

const seedUserSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Invalid email address")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters"),
});

const seedUsersArraySchema = z.array(seedUserSchema).min(1).max(10);

function parseCliArgs(args: string[]): {
  email?: string;
  password?: string;
  updatePassword: boolean;
} {
  let email: string | undefined;
  let password: string | undefined;
  let updatePassword = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--email" && args[i + 1]) {
      email = args[i + 1];
      i += 1;
    } else if (arg === "--password" && args[i + 1]) {
      password = args[i + 1];
      i += 1;
    } else if (arg === "--update-password") {
      updatePassword = true;
    }
  }

  return { email, password, updatePassword };
}

function loadUsersToSeed(): {
  users: Array<{ email: string; password: string }>;
  updatePassword: boolean;
} {
  const { email, password, updatePassword } = parseCliArgs(
    process.argv.slice(2)
  );

  // Mode 1: Single user passed via CLI flags
  // Example: npm run seed:user -- --email owner@example.com --password "StrongPassword123!"
  if (email || password) {
    if (!email || !password) {
      throw new Error("Both --email and --password must be provided.");
    }
    return {
      users: [seedUserSchema.parse({ email, password })],
      updatePassword,
    };
  }

  // Mode 2: Multiple users passed via SEED_USERS env variable (JSON array)
  // Example: SEED_USERS='[{"email":"user1@example.com","password":"StrongPassword1!"}]'
  const raw = process.env.SEED_USERS?.trim();
  if (!raw) {
    throw new Error(
      [
        "No seed users provided.",
        "Use either:",
        '  1. SEED_USERS=\'[{"email":"owner@example.com","password":"StrongPassword123!"}]\' npm run prisma:seed',
        '  2. npm run seed:user -- --email owner@example.com --password "StrongPassword123!"',
      ].join("\n")
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    throw new Error("SEED_USERS must be a valid JSON array.");
  }

  return {
    users: seedUsersArraySchema.parse(parsedJson),
    updatePassword,
  };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const { users, updatePassword } = loadUsersToSeed();

    for (const userInput of users) {
      const existing = await prisma.user.findUnique({
        where: { email: userInput.email },
        select: { id: true, email: true },
      });

      if (existing) {
        if (updatePassword) {
          const passwordHash = await bcrypt.hash(
            userInput.password,
            SALT_ROUNDS
          );
          await prisma.user.update({
            where: { id: existing.id },
            data: { password: passwordHash },
          });
          console.log(`Updated password for existing user: ${existing.email}`);
        } else {
          console.log(
            `Skipped existing user (use --update-password to reset): ${existing.email}`
          );
        }
        continue;
      }

      const passwordHash = await bcrypt.hash(userInput.password, SALT_ROUNDS);
      const created = await prisma.user.create({
        data: {
          email: userInput.email,
          password: passwordHash,
        },
        select: { id: true, email: true },
      });
      console.log(`Created user: ${created.email} (id: ${created.id})`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});

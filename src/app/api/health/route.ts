import { connection } from "next/server";

export async function GET() {
  await connection();

  return Response.json({
    roll_no: process.env.ROLL_NO ?? "",
    problem: 2,
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
  });
}

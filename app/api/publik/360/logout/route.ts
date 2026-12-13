import { NextResponse } from "next/server";
import { hapusCookieSesi360 } from "@/lib/360/auth-publik";

export async function POST() {
  const res = NextResponse.json({ berhasil: true });
  hapusCookieSesi360(res);
  return res;
}

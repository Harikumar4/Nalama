import { NextResponse } from "next/server";
import { Session } from "@/lib/auth/session";
import { SheetError } from "@/lib/patient/error";
import { PatientConstant } from "@/lib/patient/constant";
import { HeadingUtil } from "@/lib/patient/heading";
import { SheetParser } from "@/lib/patient/sheet";

export async function POST(request: Request): Promise<Response> {
  const session = await Session.current();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (session.staff.role !== "admin") return NextResponse.json({ error: "Admin only." }, { status: 403 });
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > PatientConstant.MAX_FILE_BYTES + 4096) return NextResponse.json({ error: "The file is larger than 4 MB." }, { status: 413 });
  const form = await request.formData();
  const file = form.get("file");
  const sheetName = form.get("sheet");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file." }, { status: 400 });
  try {
    const sheet = await SheetParser.parse(await file.arrayBuffer(), file.name, typeof sheetName === "string" ? sheetName : "");
    return NextResponse.json({ sheet, mapping: HeadingUtil.guess(sheet.headers) });
  } catch (error) {
    if (error instanceof SheetError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

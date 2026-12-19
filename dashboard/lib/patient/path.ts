import { revalidatePath } from "next/cache";
import { PatientUtil } from "@/lib/patient/util";

export class PatientPath {
  static revalidate(patientId: string): void {
    if (PatientUtil.isId(patientId)) revalidatePath(`/patients/${patientId}`);
  }
}

import type { SessionStaff } from "@/lib/auth/type";

export class PatientAccess {
  static canEdit(staff: SessionStaff, patient: { doctor_id: string | null; nurse_id: string | null }): boolean {
    return staff.role === "admin" || patient.doctor_id === staff.id || patient.nurse_id === staff.id;
  }
}

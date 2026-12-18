export type UserRole = 'admin' | 'school_head' | 'registrar' | 'teacher' | 'parent' | 'student';

export type ModuleId =
  | 'dashboard'
  | 'learners'
  | 'id-generator'
  | 'teacher-id'
  | 'certificate-generator'
  | 'teacher-assignment'
  | 'attendance'
  | 'learning-resources'
  | 'grades'
  | 'sf9-generator'
  | 'health-nutrition'
  | 'remarks-requirements'
  | 'school-forms'
  | 'reports-analytics'
  | 'school-calendar'
  | 'backup-restore'
  | 'user-management';

export interface TeacherAssignment {
  id: string;
  teacherEmail: string;
  teacherName: string;
  gradeLevel: string;
  section: string;
  subject: string;
  learnerIds: string[];
  schoolYear: string;
  assignedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolSettings {
  id?: string;
  schoolName: string;
  schoolId: string;
  schoolAddress: string;
  division: string;
  region: string;
  schoolHeadName: string;
  schoolHeadTitle: string;
  currentSchoolYear: string;
  logoDataUrl: string;
  idThemeColor: string;
  idTemplateStyle: 'malaya' | 'aroroy';
  updatedBy: string;
  updatedAt?: unknown;
}

export interface AuthorizedAccount {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedSection: string;
  linkedLearnerId: string;
  employeeId?: string;
  position?: string;
  department?: string;
  assignedGrade?: string;
  contactNumber?: string;
  facePhotoDataUrl?: string;
  requireFaceVerification?: boolean;
  pinHash?: string;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedSection: string;
  linkedLearnerId: string;
  employeeId?: string;
  position?: string;
  department?: string;
  assignedGrade?: string;
  contactNumber?: string;
  facePhotoDataUrl?: string;
  requireFaceVerification?: boolean;
  faceVerified?: boolean;
  lastFaceCaptureDataUrl?: string;
  pinHash?: string;
  pinVerified?: boolean;
  active: boolean;
  lastLoginAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PinPass {
  pinHash: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedSection: string;
  linkedLearnerId: string;
  employeeId?: string;
  position?: string;
  department?: string;
  assignedGrade?: string;
  contactNumber?: string;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Personnel {
  id: string;
  employeeId: string;
  fullName: string;
  category: 'Teaching' | 'Non-Teaching';
  position: string;
  department: string;
  assignedGrade: string;
  assignedSection: string;
  email: string;
  contactNumber: string;
  facePhotoDataUrl?: string;
  dateOfBirth?: string;
  civilStatus?: string;
  address?: string;
  gsisIdNo?: string;
  tinNo?: string;
  emergencyContactName?: string;
  emergencyContactNumber?: string;
  signatureDataUrl?: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Learner {
  id: string;
  lrn: string;
  lastName: string;
  firstName: string;
  middleName: string;
  extensionName: string;
  fullName: string;
  photoDataUrl: string;
  dateOfBirth: string;
  age: number;
  gender: 'Male' | 'Female';
  gradeLevel: string;
  section: string;
  schoolYear: string;
  trackStrand: string;
  curriculum: string;
  adviserName: string;
  address: string;
  parentGuardianName: string;
  parentGuardianRelation: string;
  emergencyContact: string;
  enrollmentStatus: 'Enrolled' | 'Pending' | 'Transferred Out' | 'Dropped' | 'Archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface AttendanceRecord {
  id: string;
  learnerId: string;
  lrn: string;
  learnerName: string;
  gradeLevel: string;
  section: string;
  schoolYear: string;
  date: string;
  month: string;
  status: AttendanceStatus;
  remarks: string;
  recordedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GradeRecord {
  id: string;
  learnerId: string;
  lrn: string;
  learnerName: string;
  gradeLevel: string;
  section: string;
  schoolYear: string;
  subject: string;
  q1: number | null;
  q2: number | null;
  q3: number | null;
  q4: number | null;
  finalRating: number | null;
  remarks: 'Passed' | 'Failed' | 'Incomplete';
  encodedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BmiCategory = 'Severely Wasted' | 'Wasted' | 'Normal' | 'Overweight' | 'Obese';
export type HfaCategory = 'Severely Stunted' | 'Stunted' | 'Normal' | 'Tall';

export interface HealthRecord {
  id: string;
  learnerId: string;
  lrn: string;
  learnerName: string;
  gender: 'Male' | 'Female';
  ageYears: number;
  gradeLevel: string;
  section: string;
  schoolYear: string;
  heightCm: number;
  weightKg: number;
  bmi: number;
  bmiStatus: BmiCategory;
  hfaStatus: HfaCategory;
  monitoringDate: string;
  notes: string;
  recordedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookIssue {
  id: string;
  learnerId: string;
  learnerName: string;
  gradeLevel: string;
  section: string;
  schoolYear: string;
  bookTitle: string;
  subject: string;
  dateIssued: string;
  dateReturned: string;
  condition: 'Good' | 'Damaged' | 'Lost';
  status: 'Issued' | 'Returned';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearnerRequirement {
  id: string;
  learnerId: string;
  lrn: string;
  learnerName: string;
  gradeLevel: string;
  section: string;
  schoolYear: string;
  documentName: string;
  status: 'Submitted' | 'Pending';
  teacherRemark: string;
  note: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearningResource {
  id: string;
  title: string;
  description: string;
  gradeLevel: string;
  subject: string;
  schoolYear: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX' | 'PPTX' | 'XLSX' | 'IMAGE' | 'OTHER';
  fileSizeBytes: number;
  fileDataUrl: string;
  uploadedBy: string;
  createdAt?: unknown;
}

export interface CalendarEvent {
  id: string;
  title: string;
  category: 'School Event' | 'Examination' | 'Holiday' | 'Announcement';
  startDate: string;
  endDate: string;
  description: string;
  location: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface GeneratedForm {
  id: string;
  formType: 'SF1' | 'SF2' | 'SF3' | 'SF4' | 'SF5' | 'SF6' | 'SF7' | 'SF8' | 'SF9' | 'SF10' | 'CERTIFICATE' | 'CLEARANCE';
  title: string;
  schoolYear: string;
  gradeLevel: string;
  section: string;
  learnerId: string;
  learnerName: string;
  generatedBy: string;
  createdAt?: unknown;
}

export interface BackupRecord {
  id: string;
  label: string;
  backupType: 'Manual' | 'Scheduled';
  recordCount: number;
  createdBy: string;
  createdAt?: unknown;
  snapshot: Record<string, unknown>;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  module: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export const GRADE_LEVELS = [
  'Kindergarten',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

export const SHS_GRADE_LEVELS = ['Grade 11', 'Grade 12'] as const;

export const SHS_ACADEMIC_TRACKS = [
  'Academic - STEM',
  'Academic - ABM',
  'Academic - HUMSS',
  'Academic - GAS',
] as const;

export function isSeniorHighGrade(gradeLevel: string): boolean {
  return gradeLevel === 'Grade 11' || gradeLevel === 'Grade 12';
}

export const SCHOOL_YEARS = ['2024-2025', '2025-2026', '2026-2027', '2027-2028'] as const;

export const DEFAULT_SUBJECTS = [
  'Filipino',
  'English',
  'Mathematics',
  'Science',
  'Araling Panlipunan',
  'Edukasyon sa Pagpapakatao (EsP)',
  'Technology and Livelihood Education (TLE)',
  'MAPEH',
] as const;

export const STANDARD_REQUIREMENTS = [
  'PSA Birth Certificate',
  'SF9 (Report Card)',
  'SF10 (Permanent Record)',
  'Certificate of Good Moral Character',
  'Medical / Dental Certificate',
  '2x2 ID Picture (4 pcs)',
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  school_head: 'School Head',
  registrar: 'Registrar',
  teacher: 'Teacher',
  parent: 'Parent / Guardian',
  student: 'Learner / Student',
};

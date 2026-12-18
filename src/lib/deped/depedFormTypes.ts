export type DepEdFormCode =
  | 'SF1'
  | 'SF2'
  | 'SF3'
  | 'SF4'
  | 'SF5'
  | 'SF6'
  | 'SF7'
  | 'SF8'
  | 'SF9'
  | 'SF10';

export interface DepEdFormSpec {
  code: DepEdFormCode;
  shortLabel: string;
  officialTitle: string;
  replacesSubtitle: string;
  depEdOrderRef: string;
  orientation: 'landscape' | 'portrait';
  primaryFormat: 'xlsx' | 'docx';
  scope: 'class' | 'school' | 'learner';
}

export const DEPED_FORM_SPECS: Record<DepEdFormCode, DepEdFormSpec> = {
  SF1: {
    code: 'SF1',
    shortLabel: 'SF1 · School Register',
    officialTitle: 'School Form 1 (SF1) School Register',
    replacesSubtitle: '(This replaces Form 1, Master List & STS Form 2-Family Background and Profile)',
    depEdOrderRef: 'DepEd Order No. 4, s. 2014',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'class',
  },
  SF2: {
    code: 'SF2',
    shortLabel: 'SF2 · Daily Attendance',
    officialTitle: 'School Form 2 (SF2) Daily Attendance Report of Learners',
    replacesSubtitle: '(This replaces Form 1, Form 2 & STS Form 4 - Absenteeism and Dropout Profile)',
    depEdOrderRef: 'DepEd Order No. 4, s. 2014',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'class',
  },
  SF3: {
    code: 'SF3',
    shortLabel: 'SF3 · Books Issued',
    officialTitle: 'School Form 3 (SF3) Books Issued and Returned',
    replacesSubtitle: '(This replaces Form 1 & Textbook Distribution Record)',
    depEdOrderRef: 'DepEd Order No. 4, s. 2014',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'class',
  },
  SF4: {
    code: 'SF4',
    shortLabel: 'SF4 · Monthly Movement',
    officialTitle: "School Form 4 (SF4) Monthly Learner's Movement and Attendance",
    replacesSubtitle: '(This replaces Form 3 & STS Form 4 - Absenteeism and Dropout Profile)',
    depEdOrderRef: 'DepEd Order No. 4, s. 2014',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'school',
  },
  SF5: {
    code: 'SF5',
    shortLabel: 'SF5 · Promotion Report',
    officialTitle: 'School Form 5 (SF5) Report on Promotion and Learning Progress & Achievement',
    replacesSubtitle: '(Revised to conform with the instructions of DepEd Order 8, s. 2015)',
    depEdOrderRef: 'DepEd Order No. 8, s. 2015',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'class',
  },
  SF6: {
    code: 'SF6',
    shortLabel: 'SF6 · Summarized Promotion',
    officialTitle: 'School Form 6 (SF6) Summarized Report on Promotion and Learning Progress & Achievement',
    replacesSubtitle: '(This replaces Form 18-A & Form 18-E2 Summary)',
    depEdOrderRef: 'DepEd Order No. 8, s. 2015',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'school',
  },
  SF7: {
    code: 'SF7',
    shortLabel: 'SF7 · Personnel Assignment',
    officialTitle: 'School Form 7 (SF7) School Personnel Assignment List and Basic Profile',
    replacesSubtitle: '(This replaces Form 12 - Monthly Status Report for Teachers, Form 19 - Assignment List, & Form 29 - Teacher Program)',
    depEdOrderRef: 'DepEd Order No. 4, s. 2014',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'school',
  },
  SF8: {
    code: 'SF8',
    shortLabel: 'SF8 · Health & Nutrition',
    officialTitle: "School Form 8 (SF8) Learner's Basic Health and Nutrition Report",
    replacesSubtitle: '(For all Grade Levels)',
    depEdOrderRef: 'DepEd Order No. 4, s. 2014',
    orientation: 'landscape',
    primaryFormat: 'xlsx',
    scope: 'class',
  },
  SF9: {
    code: 'SF9',
    shortLabel: 'SF9 · Report Card',
    officialTitle: "School Form 9 (SF9) Learner's Progress Report Card",
    replacesSubtitle: '(Formerly Form 138 - Pursuant to DepEd Order No. 8, s. 2015)',
    depEdOrderRef: 'DepEd Order No. 8, s. 2015',
    orientation: 'portrait',
    primaryFormat: 'docx',
    scope: 'learner',
  },
  SF10: {
    code: 'SF10',
    shortLabel: 'SF10 · Permanent Record',
    officialTitle: "School Form 10 (SF10) Learner's Permanent Academic Record",
    replacesSubtitle: '(Formerly Form 137 - Official Academic Transcript)',
    depEdOrderRef: 'DepEd Order No. 58, s. 2017',
    orientation: 'portrait',
    primaryFormat: 'docx',
    scope: 'learner',
  },
};

export interface DepEdFormFlag {
  id: string;
  severity: 'required' | 'recommended';
  recordLabel: string;
  fieldLabel: string;
  cellRef: string;
  message: string;
  editableKey?: string;
}

export type DepEdCellOverrideMap = Record<string, string>;

export interface DepEdMetaField {
  key: string;
  label: string;
  value: string;
  cellRef: string;
  required?: boolean;
  editable?: boolean;
  colSpan?: number;
}

export interface DepEdColumnDef {
  key: string;
  label: string;
  groupLabel?: string;
  align?: 'left' | 'center' | 'right';
  widthCh?: number;
  excelWidth?: number;
  mono?: boolean;
}

export interface DepEdCellData {
  value: string;
  editableKey?: string;
  cellRef?: string;
  missing?: boolean;
  required?: boolean;
  align?: 'left' | 'center' | 'right';
  mono?: boolean;
  inputType?: 'text' | 'number' | 'select';
  options?: string[];
  colSpan?: number;
}

export interface DepEdTableRow {
  id: string;
  rowKind: 'data' | 'subtotal' | 'total';
  cells: Record<string, DepEdCellData>;
}

export interface DepEdTableSection {
  id: string;
  title: string;
  columns: DepEdColumnDef[];
  rows: DepEdTableRow[];
}

export interface DepEdSummaryBlock {
  id: string;
  title: string;
  headers: string[];
  rows: {
    label: string;
    values: (string | number)[];
    isTotal?: boolean;
  }[];
}

export interface DepEdSf9CoreValueRow {
  coreValue: string;
  statement: string;
  q1Key: string;
  q1: string;
  q2Key: string;
  q2: string;
  q3Key: string;
  q3: string;
  q4Key: string;
  q4: string;
}

export interface DepEdSf9CardModel {
  variant: 'ES' | 'JHS' | 'SHS';
  learnerName: string;
  lrn: string;
  age: string;
  sex: string;
  grade: string;
  section: string;
  schoolYear: string;
  trackStrand: string;
  adviserName: string;
  gradeRows: {
    id: string;
    subject: string;
    q1: string;
    q2: string;
    q3: string;
    q4: string;
    finalRating: string;
    remarks: string;
  }[];
  generalAverage: string;
  generalRemarks: string;
  observedValues: DepEdSf9CoreValueRow[];
  monthlyAttendance: {
    monthLabel: string;
    monthKey: string;
    schoolDays: number;
    daysPresent: number;
    daysAbsent: number;
    daysTardy: number;
  }[];
  totalSchoolDays: number;
  totalPresent: number;
  totalAbsent: number;
  totalTardy: number;
  adviserRemarksKey: string;
  adviserRemarks: string;
  transferAdmittedToGradeKey: string;
  transferAdmittedToGrade: string;
  transferSectionKey: string;
  transferSection: string;
  transferEligibilityKey: string;
  transferEligibility: string;
}

export interface DepEdSf10ScholasticBox {
  id: string;
  school: string;
  schoolId: string;
  district: string;
  division: string;
  region: string;
  classifiedGrade: string;
  section: string;
  schoolYear: string;
  adviserName: string;
  trackStrand: string;
  rows: {
    subject: string;
    q1: string;
    q2: string;
    q3: string;
    q4: string;
    finalRating: string;
    remarks: string;
  }[];
  generalAverage: string;
  generalRemarks: string;
  remedialRows: {
    subject: string;
    finalRating: string;
    remedialMark: string;
    recomputedGrade: string;
    remarks: string;
  }[];
}

export interface DepEdSf10RecordModel {
  variant: 'ES' | 'JHS' | 'SHS';
  lastName: string;
  firstName: string;
  extensionName: string;
  middleName: string;
  lrn: string;
  birthdate: string;
  sex: string;
  eligibilityCompleterKey: string;
  eligibilityCompleter: string;
  eligibilityGenAvgKey: string;
  eligibilityGenAvg: string;
  eligibilitySchoolKey: string;
  eligibilitySchool: string;
  eligibilitySchoolIdKey: string;
  eligibilitySchoolId: string;
  eligibilitySchoolAddressKey: string;
  eligibilitySchoolAddress: string;
  eligibilityOtherCredentialKey: string;
  eligibilityOtherCredential: string;
  scholasticBoxes: DepEdSf10ScholasticBox[];
  certificationEligibleGradeKey: string;
  certificationEligibleGrade: string;
  certificationDateKey: string;
  certificationDate: string;
}

export interface DepEdSignatories {
  preparedByLabel: string;
  preparedByName: string;
  preparedByTitle: string;
  preparedByKey: string;
  certifiedByLabel: string;
  certifiedByName: string;
  certifiedByTitle: string;
  certifiedByKey: string;
  reviewedByLabel?: string;
  reviewedByName?: string;
  reviewedByTitle?: string;
  reviewedByKey?: string;
}

export interface DepEdFormDocument {
  spec: DepEdFormSpec;
  scopeKey: string;
  metadataBoxes: DepEdMetaField[];
  tableSections: DepEdTableSection[];
  summaryTables: DepEdSummaryBlock[];
  sf9Card?: DepEdSf9CardModel;
  sf10Record?: DepEdSf10RecordModel;
  signatories: DepEdSignatories;
  legendNotes: string[];
  flags: DepEdFormFlag[];
}

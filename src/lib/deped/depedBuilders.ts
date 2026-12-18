import {
  DEPED_FORM_SPECS,
  type DepEdCellData,
  type DepEdCellOverrideMap,
  type DepEdColumnDef,
  type DepEdFormCode,
  type DepEdFormDocument,
  type DepEdFormFlag,
  type DepEdMetaField,
  type DepEdSf10ScholasticBox,
  type DepEdSf9CoreValueRow,
  type DepEdSummaryBlock,
  type DepEdTableRow,
  type DepEdTableSection,
} from './depedFormTypes';
import {
  GRADE_LEVELS,
  type AttendanceRecord,
  type BookIssue,
  type GradeRecord,
  type HealthRecord,
  type Learner,
  type Personnel,
  type SchoolSettings,
} from '../../types/sdms';

export interface DepEdBuildInput {
  formType: DepEdFormCode;
  schoolSettings: SchoolSettings;
  schoolYear: string;
  gradeLevel: string;
  section: string;
  month: string; // YYYY-MM
  learners: Learner[];
  personnel: Personnel[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  healthRecords: HealthRecord[];
  booksIssued: BookIssue[];
  activeLearner: Learner | null;
  overrides: DepEdCellOverrideMap;
}

function getVal(
  overrides: DepEdCellOverrideMap,
  scopeKey: string,
  key: string,
  fallbackFromDb = '',
): string {
  const fullKey = `${scopeKey}::${key}`;
  if (Object.prototype.hasOwnProperty.call(overrides, fullKey)) {
    return overrides[fullKey];
  }
  return fallbackFromDb;
}

function formatDateMmDdYyyy(iso: string): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return `${m[2]}/${m[3]}/${m[1]}`;
}

function formatLastFirstMiddle(l: Learner): string {
  const ext = l.extensionName?.trim() ? ` ${l.extensionName.trim()}` : '';
  const mid = l.middleName?.trim() ? ` ${l.middleName.trim()}` : '';
  if (l.lastName && l.firstName) {
    return `${l.lastName.trim()}, ${l.firstName.trim()}${ext}${mid}`;
  }
  return l.fullName || '';
}

function sortByName(list: Learner[]): Learner[] {
  return [...list].sort((a, b) => formatLastFirstMiddle(a).localeCompare(formatLastFirstMiddle(b)));
}

function resolveAdviser(
  learners: Learner[],
  personnel: Personnel[],
  gradeLevel: string,
  section: string,
): string {
  const fromLearner = learners.find((l) => l.adviserName?.trim())?.adviserName?.trim();
  if (fromLearner) return fromLearner;
  const fromStaff = personnel.find(
    (p) =>
      (gradeLevel === 'All' || !p.assignedGrade || p.assignedGrade === gradeLevel) &&
      (section === 'All' || !p.assignedSection || p.assignedSection === section),
  );
  return fromStaff?.fullName?.trim() || '';
}

function makeCell(
  value: string,
  scopeKey: string,
  editableKey: string,
  cellRef: string,
  opts?: {
    required?: boolean;
    align?: 'left' | 'center' | 'right';
    mono?: boolean;
    inputType?: 'text' | 'number' | 'select';
    options?: string[];
  },
): DepEdCellData {
  const clean = value ?? '';
  return {
    value: clean,
    editableKey: `${scopeKey}::${editableKey}`,
    cellRef,
    missing: clean.trim().length === 0,
    required: opts?.required,
    align: opts?.align,
    mono: opts?.mono,
    inputType: opts?.inputType,
    options: opts?.options,
  };
}

function pushFlag(
  flags: DepEdFormFlag[],
  scopeKey: string,
  severity: 'required' | 'recommended',
  recordLabel: string,
  fieldLabel: string,
  cellRef: string,
  message: string,
  editableKey?: string,
) {
  flags.push({
    id: `${recordLabel}_${fieldLabel}_${cellRef}_${flags.length}`,
    severity,
    recordLabel,
    fieldLabel,
    cellRef,
    message,
    editableKey: editableKey ? `${scopeKey}::${editableKey}` : undefined,
  });
}

function getMonthWeekdays(monthIso: string): { day: number; iso: string; weekdayShort: string }[] {
  const [yStr, mStr] = monthIso.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return [];
  const daysInMonth = new Date(y, m, 0).getDate();
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const result: { day: number; iso: string; weekdayShort: string }[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    if (dow >= 1 && dow <= 5) {
      result.push({
        day: d,
        iso: `${yStr}-${mStr}-${String(d).padStart(2, '0')}`,
        weekdayShort: names[dow],
      });
    }
  }
  return result.slice(0, 25);
}

function formatMonthLabel(monthIso: string): string {
  const [y, m] = monthIso.split('-').map(Number);
  if (!y || !m) return monthIso;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function parseAddressParts(address: string): {
  houseStreet: string;
  barangay: string;
  municipality: string;
  province: string;
} {
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 4) {
    return {
      houseStreet: parts.slice(0, parts.length - 3).join(', '),
      barangay: parts[parts.length - 3],
      municipality: parts[parts.length - 2],
      province: parts[parts.length - 1],
    };
  }
  if (parts.length === 3) {
    return {
      houseStreet: parts[0],
      barangay: parts[1],
      municipality: '',
      province: parts[2],
    };
  }
  if (parts.length === 2) {
    return {
      houseStreet: parts[0],
      barangay: '',
      municipality: '',
      province: parts[1],
    };
  }
  if (parts.length === 1) {
    return {
      houseStreet: parts[0],
      barangay: '',
      municipality: '',
      province: '',
    };
  }
  return { houseStreet: '', barangay: '', municipality: '', province: '' };
}

function buildCommonMetaBoxes(
  input: DepEdBuildInput,
  scopeKey: string,
  flags: DepEdFormFlag[],
  extraBoxes: DepEdMetaField[],
): DepEdMetaField[] {
  const { schoolSettings, schoolYear, gradeLevel, section } = input;
  const schoolId = getVal(input.overrides, scopeKey, 'meta.schoolId', schoolSettings.schoolId);
  const region = getVal(input.overrides, scopeKey, 'meta.region', schoolSettings.region);
  const division = getVal(input.overrides, scopeKey, 'meta.division', schoolSettings.division);
  const district = getVal(input.overrides, scopeKey, 'meta.district', '');
  const schoolName = getVal(input.overrides, scopeKey, 'meta.schoolName', schoolSettings.schoolName);
  const sy = getVal(input.overrides, scopeKey, 'meta.schoolYear', schoolYear);

  if (!schoolId.trim()) {
    pushFlag(flags, scopeKey, 'required', 'School Header', 'School ID', 'E5', 'School ID is missing in School Settings.', 'meta.schoolId');
  }
  if (!schoolName.trim()) {
    pushFlag(flags, scopeKey, 'required', 'School Header', 'School Name', 'E7', 'School Name is missing.', 'meta.schoolName');
  }
  if (!division.trim()) {
    pushFlag(flags, scopeKey, 'required', 'School Header', 'Division', 'M5', 'Division is missing.', 'meta.division');
  }
  if (!region.trim()) {
    pushFlag(flags, scopeKey, 'required', 'School Header', 'Region', 'K5', 'Region is missing.', 'meta.region');
  }
  if (!district.trim()) {
    pushFlag(flags, scopeKey, 'recommended', 'School Header', 'District', 'P5', 'District is not set in School Profile — fill if required by Division.', 'meta.district');
  }

  const base: DepEdMetaField[] = [
    { key: `${scopeKey}::meta.schoolId`, label: 'School ID', value: schoolId, cellRef: 'E5', required: true, editable: true },
    { key: `${scopeKey}::meta.region`, label: 'Region', value: region, cellRef: 'K5', required: true, editable: true },
    { key: `${scopeKey}::meta.division`, label: 'Division', value: division, cellRef: 'M5', required: true, editable: true },
    { key: `${scopeKey}::meta.district`, label: 'District', value: district, cellRef: 'P5', required: false, editable: true },
    { key: `${scopeKey}::meta.schoolName`, label: 'Name of School', value: schoolName, cellRef: 'E7', required: true, editable: true, colSpan: 2 },
    { key: `${scopeKey}::meta.schoolYear`, label: 'School Year', value: sy, cellRef: 'K7', required: true, editable: true },
  ];

  if (DEPED_FORM_SPECS[input.formType].scope !== 'school' && input.formType !== 'SF9' && input.formType !== 'SF10') {
    const grVal = getVal(input.overrides, scopeKey, 'meta.gradeLevel', gradeLevel === 'All' ? '' : gradeLevel);
    const secVal = getVal(input.overrides, scopeKey, 'meta.section', section === 'All' ? '' : section);
    if (!grVal.trim()) {
      pushFlag(flags, scopeKey, 'recommended', 'Class Filter', 'Grade Level', 'M7', 'Select a specific Grade Level or enter one for official class-level submission.', 'meta.gradeLevel');
    }
    if (!secVal.trim()) {
      pushFlag(flags, scopeKey, 'recommended', 'Class Filter', 'Section', 'P7', 'Select a specific Section for official DepEd class submission.', 'meta.section');
    }
    base.push(
      { key: `${scopeKey}::meta.gradeLevel`, label: 'Grade Level', value: grVal, cellRef: 'M7', required: false, editable: true },
      { key: `${scopeKey}::meta.section`, label: 'Section', value: secVal, cellRef: 'P7', required: false, editable: true },
    );
  }

  return [...base, ...extraBoxes];
}

function buildSignatories(
  input: DepEdBuildInput & { specScope: 'class' | 'school' | 'learner' },
  scopeKey: string,
  flags: DepEdFormFlag[],
  preparedRoleLabel: string,
  defaultPreparedName: string,
  preparedTitle: string,
  certifiedRoleLabel = 'Certified Correct:',
) {
  const prepName = getVal(input.overrides, scopeKey, 'sig.preparedBy', defaultPreparedName);
  const certName = getVal(input.overrides, scopeKey, 'sig.certifiedBy', input.schoolSettings.schoolHeadName);
  const certTitle = getVal(input.overrides, scopeKey, 'sig.certifiedTitle', input.schoolSettings.schoolHeadTitle);

  if (!prepName.trim()) {
    pushFlag(
      flags,
      scopeKey,
      'required',
      'Signatories',
      preparedTitle,
      'Prepared By',
      `${preparedTitle} name is missing from the database. Enter before official submission.`,
      'sig.preparedBy',
    );
  }
  if (!certName.trim()) {
    pushFlag(
      flags,
      scopeKey,
      'required',
      'Signatories',
      'School Head / Principal',
      'Certified Correct',
      'School Head name is missing in School Settings.',
      'sig.certifiedBy',
    );
  }

  return {
    preparedByLabel: preparedRoleLabel,
    preparedByName: prepName,
    preparedByTitle: preparedTitle,
    preparedByKey: `${scopeKey}::sig.preparedBy`,
    certifiedByLabel: certifiedRoleLabel,
    certifiedByName: certName,
    certifiedByTitle: certTitle,
    certifiedByKey: `${scopeKey}::sig.certifiedBy`,
  };
}

export function buildOfficialDepEdForm(rawInput: DepEdBuildInput): DepEdFormDocument {
  const spec = DEPED_FORM_SPECS[rawInput.formType];
  const scopeId =
    spec.scope === 'learner'
      ? rawInput.activeLearner?.id || 'none'
      : spec.scope === 'school'
        ? `${rawInput.schoolYear}_${rawInput.month}`
        : `${rawInput.schoolYear}_${rawInput.gradeLevel}_${rawInput.section}_${rawInput.month}`;
  const scopeKey = `${rawInput.formType}::${scopeId}`;
  const flags: DepEdFormFlag[] = [];
  const input = { ...rawInput, specScope: spec.scope };

  // =========================================================================
  // SF1: SCHOOL REGISTER
  // =========================================================================
  if (rawInput.formType === 'SF1') {
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, []);
    const columns: DepEdColumnDef[] = [
      { key: 'lrn', label: 'LRN', align: 'center', excelWidth: 15, mono: true },
      { key: 'name', label: 'NAME (Last Name, First Name, Name Extension, Middle Name)', align: 'left', excelWidth: 30 },
      { key: 'sex', label: 'Sex (M/F)', align: 'center', excelWidth: 8 },
      { key: 'birthdate', label: 'BIRTH DATE (mm/dd/yyyy)', align: 'center', excelWidth: 13, mono: true },
      { key: 'age', label: 'AGE as of 1st Friday June', align: 'center', excelWidth: 10, mono: true },
      { key: 'motherTongue', label: 'MOTHER TONGUE', align: 'center', excelWidth: 14 },
      { key: 'ipGroup', label: 'IP (Ethnic Group)', align: 'center', excelWidth: 14 },
      { key: 'religion', label: 'RELIGION', align: 'center', excelWidth: 14 },
      { key: 'houseStreet', label: 'House # / Street / Sitio / Purok', groupLabel: 'ADDRESS', align: 'left', excelWidth: 18 },
      { key: 'barangay', label: 'Barangay', groupLabel: 'ADDRESS', align: 'left', excelWidth: 15 },
      { key: 'municipality', label: 'Municipality / City', groupLabel: 'ADDRESS', align: 'left', excelWidth: 16 },
      { key: 'province', label: 'Province', groupLabel: 'ADDRESS', align: 'left', excelWidth: 15 },
      { key: 'fatherName', label: "Father's Name (Last, First, Middle)", groupLabel: 'PARENTS', align: 'left', excelWidth: 22 },
      { key: 'motherName', label: "Mother's Maiden Name (Last, First, Middle)", groupLabel: 'PARENTS', align: 'left', excelWidth: 22 },
      { key: 'guardianName', label: 'Name', groupLabel: 'GUARDIAN', align: 'left', excelWidth: 22 },
      { key: 'guardianRel', label: 'Relationship', groupLabel: 'GUARDIAN', align: 'center', excelWidth: 13 },
      { key: 'contact', label: 'Contact Number of Parent or Guardian', align: 'center', excelWidth: 16, mono: true },
      { key: 'remarks', label: 'REMARKS', align: 'left', excelWidth: 18 },
    ];

    const males = sortByName(rawInput.learners.filter((l) => l.gender === 'Male'));
    const females = sortByName(rawInput.learners.filter((l) => l.gender === 'Female'));

    const buildSf1Rows = (group: Learner[], groupTag: string, startRowNum: number): DepEdTableRow[] => {
      return group.map((l, idx) => {
        const r = startRowNum + idx;
        const label = formatLastFirstMiddle(l);
        const addr = parseAddressParts(l.address || '');
        const relLower = (l.parentGuardianRelation || '').toLowerCase();

        const lrnVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.lrn`, l.lrn || '');
        const dobVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.dob`, formatDateMmDdYyyy(l.dateOfBirth));
        const ageVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.age`, l.age ? String(l.age) : '');
        const mtVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.mt`, '');
        const ipVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.ip`, '');
        const relVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.rel`, '');
        const houseVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.house`, addr.houseStreet);
        const brgyVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.brgy`, addr.barangay);
        const muniVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.muni`, addr.municipality);
        const provVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.prov`, addr.province);
        const fatherVal = getVal(
          rawInput.overrides,
          scopeKey,
          `sf1.${l.id}.father`,
          relLower.includes('father') ? l.parentGuardianName || '' : '',
        );
        const motherVal = getVal(
          rawInput.overrides,
          scopeKey,
          `sf1.${l.id}.mother`,
          relLower.includes('mother') ? l.parentGuardianName || '' : '',
        );
        const guardNameVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.gname`, l.parentGuardianName || '');
        const guardRelVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.grel`, l.parentGuardianRelation || '');
        const contactVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.contact`, l.emergencyContact || '');
        const remarkDefault =
          l.enrollmentStatus === 'Transferred Out'
            ? 'T/O'
            : l.enrollmentStatus === 'Dropped'
              ? 'DRP'
              : '';
        const remarksVal = getVal(rawInput.overrides, scopeKey, `sf1.${l.id}.remarks`, remarkDefault);

        if (!/^\d{12}$/.test(lrnVal.trim())) {
          pushFlag(flags, scopeKey, 'required', label, '12-Digit LRN', `A${r}`, 'LRN is missing or not 12 digits.', `sf1.${l.id}.lrn`);
        }
        if (!dobVal.trim()) {
          pushFlag(flags, scopeKey, 'required', label, 'Birth Date', `D${r}`, 'Date of birth is missing.', `sf1.${l.id}.dob`);
        }
        if (!mtVal.trim()) {
          pushFlag(flags, scopeKey, 'recommended', label, 'Mother Tongue', `F${r}`, 'Mother Tongue not stored in learner profile.', `sf1.${l.id}.mt`);
        }
        if (!brgyVal.trim() || !muniVal.trim()) {
          pushFlag(flags, scopeKey, 'recommended', label, 'Barangay / Municipality', `J${r}:K${r}`, 'Full DepEd address breakdown (Barangay / Municipality) is incomplete.', `sf1.${l.id}.brgy`);
        }
        if (!guardNameVal.trim()) {
          pushFlag(flags, scopeKey, 'required', label, 'Parent / Guardian Name', `O${r}`, 'Guardian name is missing.', `sf1.${l.id}.gname`);
        }
        if (!contactVal.trim()) {
          pushFlag(flags, scopeKey, 'recommended', label, 'Parent / Guardian Contact', `Q${r}`, 'Contact number is missing.', `sf1.${l.id}.contact`);
        }

        return {
          id: `${groupTag}_${l.id}`,
          rowKind: 'data',
          cells: {
            lrn: makeCell(lrnVal, scopeKey, `sf1.${l.id}.lrn`, `A${r}`, { required: true, align: 'center', mono: true }),
            name: makeCell(label, scopeKey, `sf1.${l.id}.name`, `B${r}`, { required: true }),
            sex: makeCell(l.gender === 'Male' ? 'M' : 'F', scopeKey, `sf1.${l.id}.sex`, `C${r}`, { align: 'center' }),
            birthdate: makeCell(dobVal, scopeKey, `sf1.${l.id}.dob`, `D${r}`, { required: true, align: 'center', mono: true }),
            age: makeCell(ageVal, scopeKey, `sf1.${l.id}.age`, `E${r}`, { align: 'center', mono: true }),
            motherTongue: makeCell(mtVal, scopeKey, `sf1.${l.id}.mt`, `F${r}`, { align: 'center' }),
            ipGroup: makeCell(ipVal, scopeKey, `sf1.${l.id}.ip`, `G${r}`, { align: 'center' }),
            religion: makeCell(relVal, scopeKey, `sf1.${l.id}.rel`, `H${r}`, { align: 'center' }),
            houseStreet: makeCell(houseVal, scopeKey, `sf1.${l.id}.house`, `I${r}`),
            barangay: makeCell(brgyVal, scopeKey, `sf1.${l.id}.brgy`, `J${r}`),
            municipality: makeCell(muniVal, scopeKey, `sf1.${l.id}.muni`, `K${r}`),
            province: makeCell(provVal, scopeKey, `sf1.${l.id}.prov`, `L${r}`),
            fatherName: makeCell(fatherVal, scopeKey, `sf1.${l.id}.father`, `M${r}`),
            motherName: makeCell(motherVal, scopeKey, `sf1.${l.id}.mother`, `N${r}`),
            guardianName: makeCell(guardNameVal, scopeKey, `sf1.${l.id}.gname`, `O${r}`, { required: true }),
            guardianRel: makeCell(guardRelVal, scopeKey, `sf1.${l.id}.grel`, `P${r}`, { align: 'center' }),
            contact: makeCell(contactVal, scopeKey, `sf1.${l.id}.contact`, `Q${r}`, { align: 'center', mono: true }),
            remarks: makeCell(remarksVal, scopeKey, `sf1.${l.id}.remarks`, `R${r}`),
          },
        };
      });
    };

    const maleRows = buildSf1Rows(males, 'M', 11);
    const femaleRows = buildSf1Rows(females, 'F', 12 + males.length);

    const tableSections: DepEdTableSection[] = [
      {
        id: 'sf1_register',
        title: 'OFFICIAL LEARNER REGISTER (SORTED ALPHABETICALLY BY SEX)',
        columns,
        rows: [
          ...maleRows,
          {
            id: 'sf1_total_male',
            rowKind: 'subtotal',
            cells: {
              lrn: { value: '' },
              name: { value: '< TOTAL MALE' },
              sex: { value: String(males.length), align: 'center', mono: true },
            },
          },
          ...femaleRows,
          {
            id: 'sf1_total_female',
            rowKind: 'subtotal',
            cells: {
              lrn: { value: '' },
              name: { value: '< TOTAL FEMALE' },
              sex: { value: String(females.length), align: 'center', mono: true },
            },
          },
          {
            id: 'sf1_combined',
            rowKind: 'total',
            cells: {
              lrn: { value: '' },
              name: { value: '< COMBINED TOTAL' },
              sex: { value: String(males.length + females.length), align: 'center', mono: true },
            },
          },
        ],
      },
    ];

    const summaryTables: DepEdSummaryBlock[] = [
      {
        id: 'sf1_summary',
        title: 'REGISTER SUMMARY',
        headers: ['Category', 'Count'],
        rows: [
          { label: 'BoSY Male', values: [males.length] },
          { label: 'BoSY Female', values: [females.length] },
          { label: 'Combined Total', values: [males.length + females.length], isTotal: true },
        ],
      },
    ];

    if (rawInput.learners.length === 0) {
      pushFlag(flags, scopeKey, 'required', 'Learner Selection', 'Class Roster', 'A11', 'No learners found for the selected Grade Level / Section.');
    }

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections,
      summaryTables,
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Prepared by:',
        resolveAdviser(rawInput.learners, rawInput.personnel, rawInput.gradeLevel, rawInput.section),
        'Signature of Adviser over Printed Name',
      ),
      legendNotes: [
        'Legend / Indicator Codes: T/O - Transferred Out | T/I - Transferred In | DRP - Dropped | LE - Late Enrollment | CCT - CCT Recipient | B/A - Balik Aral | LWD - Learner with Disability',
        'Generated directly from system Learner Registry. Incomplete cells are highlighted and flagged for registrar review.',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF2: DAILY ATTENDANCE REPORT OF LEARNERS
  // =========================================================================
  if (rawInput.formType === 'SF2') {
    const monthVal = getVal(rawInput.overrides, scopeKey, 'meta.month', formatMonthLabel(rawInput.month));
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, [
      { key: `${scopeKey}::meta.month`, label: 'Report for the Month of', value: monthVal, cellRef: 'V5', required: true, editable: true },
    ]);

    const weekdays = getMonthWeekdays(rawInput.month);
    const columns: DepEdColumnDef[] = [
      { key: 'no', label: 'No.', align: 'center', excelWidth: 5, mono: true },
      { key: 'name', label: "LEARNER'S NAME (Last Name, First Name, Middle Name)", align: 'left', excelWidth: 28 },
      ...weekdays.map((wd) => ({
        key: `d_${wd.iso}`,
        label: `${wd.day}\n${wd.weekdayShort[0]}`,
        groupLabel: 'DATES (Mon–Fri Instructional Days)',
        align: 'center' as const,
        excelWidth: 4,
        mono: true,
      })),
      { key: 'absentTotal', label: 'ABSENT', groupLabel: 'TOTAL for the Month', align: 'center', excelWidth: 8, mono: true },
      { key: 'tardyTotal', label: 'TARDY', groupLabel: 'TOTAL for the Month', align: 'center', excelWidth: 8, mono: true },
      { key: 'remarks', label: 'REMARKS (If DROPPED OUT / TRANSFERRED IN/OUT)', align: 'left', excelWidth: 24 },
    ];

    const males = sortByName(rawInput.learners.filter((l) => l.gender === 'Male'));
    const females = sortByName(rawInput.learners.filter((l) => l.gender === 'Female'));

    const buildAttRows = (group: Learner[], startRow: number) => {
      const dailyTotals: Record<string, number> = {};
      weekdays.forEach((wd) => (dailyTotals[wd.iso] = 0));

      const rows: DepEdTableRow[] = group.map((l, idx) => {
        const r = startRow + idx;
        const label = formatLastFirstMiddle(l);
        const learnerLogs = rawInput.attendance.filter((a) => a.learnerId === l.id && a.month === rawInput.month);

        if (learnerLogs.length === 0) {
          pushFlag(flags, scopeKey, 'recommended', label, `Attendance (${rawInput.month})`, `C${r}`, `No attendance logs recorded for ${monthVal}.`);
        }

        let absentCount = 0;
        let tardyCount = 0;
        const cells: Record<string, DepEdCellData> = {
          no: { value: String(idx + 1), align: 'center', mono: true },
          name: { value: label, align: 'left' },
        };

        weekdays.forEach((wd, wIdx) => {
          const log = learnerLogs.find((a) => a.date === wd.iso);
          const defaultMark = log
            ? log.status === 'Absent'
              ? 'x'
              : log.status === 'Late'
                ? 'L'
                : log.status === 'Excused'
                  ? 'E'
                  : '/'
            : '';
          const val = getVal(rawInput.overrides, scopeKey, `sf2.${l.id}.${wd.iso}`, defaultMark);
          if (val === 'x' || val === 'X') absentCount++;
          else if (val === 'L' || val === 'l') {
            tardyCount++;
            dailyTotals[wd.iso] += 1;
          } else if (val === '/' || val === 'P') {
            dailyTotals[wd.iso] += 1;
          }
          cells[`d_${wd.iso}`] = makeCell(val, scopeKey, `sf2.${l.id}.${wd.iso}`, `D${r + wIdx}`, {
            align: 'center',
            mono: true,
          });
        });

        cells.absentTotal = { value: String(absentCount), align: 'center', mono: true };
        cells.tardyTotal = { value: String(tardyCount), align: 'center', mono: true };
        const defaultRemark =
          l.enrollmentStatus === 'Transferred Out'
            ? 'T/O'
            : l.enrollmentStatus === 'Dropped'
              ? 'DRP'
              : '';
        cells.remarks = makeCell(
          getVal(rawInput.overrides, scopeKey, `sf2.${l.id}.remarks`, defaultRemark),
          scopeKey,
          `sf2.${l.id}.remarks`,
          `AD${r}`,
        );

        return { id: `sf2_${l.id}`, rowKind: 'data', cells };
      });

      return { rows, dailyTotals };
    };

    const maleBuilt = buildAttRows(males, 11);
    const femaleBuilt = buildAttRows(females, 12 + males.length);

    const makeTotalRow = (id: string, title: string, totals: Record<string, number>, rowKind: 'subtotal' | 'total'): DepEdTableRow => {
      const cells: Record<string, DepEdCellData> = {
        no: { value: '' },
        name: { value: title },
      };
      weekdays.forEach((wd) => {
        cells[`d_${wd.iso}`] = { value: String(totals[wd.iso] || 0), align: 'center', mono: true };
      });
      cells.absentTotal = { value: '', align: 'center' };
      cells.tardyTotal = { value: '', align: 'center' };
      cells.remarks = { value: '' };
      return { id, rowKind, cells };
    };

    const combinedTotals: Record<string, number> = {};
    weekdays.forEach((wd) => {
      combinedTotals[wd.iso] = (maleBuilt.dailyTotals[wd.iso] || 0) + (femaleBuilt.dailyTotals[wd.iso] || 0);
    });

    const daysLoggedCount = new Set(
      rawInput.attendance
        .filter((a) => a.month === rawInput.month && rawInput.learners.some((l) => l.id === a.learnerId))
        .map((a) => a.date),
    ).size;

    const totalPresentM = Object.values(maleBuilt.dailyTotals).reduce((s, n) => s + n, 0);
    const totalPresentF = Object.values(femaleBuilt.dailyTotals).reduce((s, n) => s + n, 0);
    const adaM = daysLoggedCount > 0 ? (totalPresentM / daysLoggedCount).toFixed(2) : '0.00';
    const adaF = daysLoggedCount > 0 ? (totalPresentF / daysLoggedCount).toFixed(2) : '0.00';
    const adaT = daysLoggedCount > 0 ? ((totalPresentM + totalPresentF) / daysLoggedCount).toFixed(2) : '0.00';
    const pctM = males.length > 0 && daysLoggedCount > 0 ? `${Math.round((totalPresentM / (males.length * daysLoggedCount)) * 100)}%` : '—';
    const pctF = females.length > 0 && daysLoggedCount > 0 ? `${Math.round((totalPresentF / (females.length * daysLoggedCount)) * 100)}%` : '—';
    const pctT =
      rawInput.learners.length > 0 && daysLoggedCount > 0
        ? `${Math.round(((totalPresentM + totalPresentF) / (rawInput.learners.length * daysLoggedCount)) * 100)}%`
        : '—';

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [
        {
          id: 'sf2_attendance',
          title: `DAILY ATTENDANCE RECORD — ${monthVal.toUpperCase()}`,
          columns,
          rows: [
            ...maleBuilt.rows,
            makeTotalRow('sf2_male_total', 'MALE | TOTAL Per Day', maleBuilt.dailyTotals, 'subtotal'),
            ...femaleBuilt.rows,
            makeTotalRow('sf2_female_total', 'FEMALE | TOTAL Per Day', femaleBuilt.dailyTotals, 'subtotal'),
            makeTotalRow('sf2_combined_total', 'Combined TOTAL Per Day', combinedTotals, 'total'),
          ],
        },
      ],
      summaryTables: [
        {
          id: 'sf2_summary',
          title: `SUMMARY FOR THE MONTH OF ${monthVal.toUpperCase()} (No. of Days Logged: ${daysLoggedCount})`,
          headers: ['Indicator', 'M', 'F', 'TOTAL'],
          rows: [
            { label: 'Registered Learners as of End of Month', values: [males.length, females.length, males.length + females.length] },
            { label: 'Average Daily Attendance (ADA)', values: [adaM, adaF, adaT] },
            { label: 'Percentage of Attendance for the Month', values: [pctM, pctF, pctT] },
            {
              label: 'Dropped Out',
              values: [
                males.filter((l) => l.enrollmentStatus === 'Dropped').length,
                females.filter((l) => l.enrollmentStatus === 'Dropped').length,
                rawInput.learners.filter((l) => l.enrollmentStatus === 'Dropped').length,
              ],
            },
            {
              label: 'Transferred Out',
              values: [
                males.filter((l) => l.enrollmentStatus === 'Transferred Out').length,
                females.filter((l) => l.enrollmentStatus === 'Transferred Out').length,
                rawInput.learners.filter((l) => l.enrollmentStatus === 'Transferred Out').length,
              ],
            },
          ],
        },
      ],
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Prepared by:',
        resolveAdviser(rawInput.learners, rawInput.personnel, rawInput.gradeLevel, rawInput.section),
        'Signature of Adviser over Printed Name',
        'Attested by:',
      ),
      legendNotes: [
        'Codes: (/) Present  |  (x) Absent  |  (L) Tardy / Late  |  (E) Excused  |  T/O Transferred Out  |  DRP Dropped Out',
        'Blank date cells indicate no attendance log encoded in Attendance Center for that school day.',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF3: BOOKS ISSUED AND RETURNED
  // =========================================================================
  if (rawInput.formType === 'SF3') {
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, []);
    const distinctBooks = Array.from(
      new Set(rawInput.booksIssued.map((b) => `${b.subject || 'Subject'}::${b.bookTitle}`)),
    ).slice(0, 6);

    const columns: DepEdColumnDef[] = [
      { key: 'no', label: 'No.', align: 'center', excelWidth: 5, mono: true },
      { key: 'name', label: "LEARNER'S NAME (Last Name, First Name, Middle Name)", align: 'left', excelWidth: 30 },
      ...(distinctBooks.length > 0
        ? distinctBooks.flatMap((bk, i) => {
            const [subj, title] = bk.split('::');
            const groupTitle = `${subj} — ${title}`;
            return [
              { key: `b${i}_issued`, label: 'Date Issued', groupLabel: groupTitle, align: 'center' as const, excelWidth: 13, mono: true },
              { key: `b${i}_returned`, label: 'Date Returned / Code', groupLabel: groupTitle, align: 'center' as const, excelWidth: 15, mono: true },
            ];
          })
        : [
            { key: 'bookTitle', label: 'Subject / Title of Book', align: 'left' as const, excelWidth: 28 },
            { key: 'dateIssued', label: 'Date Issued', align: 'center' as const, excelWidth: 13, mono: true },
            { key: 'dateReturned', label: 'Date Returned', align: 'center' as const, excelWidth: 13, mono: true },
            { key: 'condition', label: 'Condition / Code', align: 'center' as const, excelWidth: 14 },
          ]),
      { key: 'remarks', label: 'REMARKS / ACTION TAKEN', align: 'left', excelWidth: 22 },
    ];

    const males = sortByName(rawInput.learners.filter((l) => l.gender === 'Male'));
    const females = sortByName(rawInput.learners.filter((l) => l.gender === 'Female'));

    const buildBookRows = (group: Learner[], startRow: number): DepEdTableRow[] =>
      group.map((l, idx) => {
        const r = startRow + idx;
        const label = formatLastFirstMiddle(l);
        const lBooks = rawInput.booksIssued.filter((b) => b.learnerId === l.id);
        if (lBooks.length === 0) {
          pushFlag(flags, scopeKey, 'recommended', label, 'Book Issuance', `C${r}`, 'No textbooks/modules logged for this learner.');
        }

        const cells: Record<string, DepEdCellData> = {
          no: { value: String(idx + 1), align: 'center', mono: true },
          name: { value: label, align: 'left' },
        };

        if (distinctBooks.length > 0) {
          distinctBooks.forEach((bk, i) => {
            const [subj, title] = bk.split('::');
            const match = lBooks.find((b) => (b.subject || 'Subject') === subj && b.bookTitle === title);
            const issuedVal = getVal(rawInput.overrides, scopeKey, `sf3.${l.id}.b${i}.iss`, match ? formatDateMmDdYyyy(match.dateIssued) : '');
            const retVal = getVal(
              rawInput.overrides,
              scopeKey,
              `sf3.${l.id}.b${i}.ret`,
              match ? (match.dateReturned ? `${formatDateMmDdYyyy(match.dateReturned)} (${match.condition})` : match.status) : '',
            );
            cells[`b${i}_issued`] = makeCell(issuedVal, scopeKey, `sf3.${l.id}.b${i}.iss`, `C${r}`, { align: 'center', mono: true });
            cells[`b${i}_returned`] = makeCell(retVal, scopeKey, `sf3.${l.id}.b${i}.ret`, `D${r}`, { align: 'center', mono: true });
          });
        } else {
          cells.bookTitle = makeCell(getVal(rawInput.overrides, scopeKey, `sf3.${l.id}.title`, ''), scopeKey, `sf3.${l.id}.title`, `C${r}`);
          cells.dateIssued = makeCell(getVal(rawInput.overrides, scopeKey, `sf3.${l.id}.iss`, ''), scopeKey, `sf3.${l.id}.iss`, `D${r}`, { align: 'center', mono: true });
          cells.dateReturned = makeCell(getVal(rawInput.overrides, scopeKey, `sf3.${l.id}.ret`, ''), scopeKey, `sf3.${l.id}.ret`, `E${r}`, { align: 'center', mono: true });
          cells.condition = makeCell(getVal(rawInput.overrides, scopeKey, `sf3.${l.id}.cond`, ''), scopeKey, `sf3.${l.id}.cond`, `F${r}`, { align: 'center' });
        }

        const unreturned = lBooks.filter((b) => b.status === 'Issued').length;
        const remarkDefault = unreturned > 0 ? `${unreturned} unreturned` : lBooks.length > 0 ? 'Cleared' : '';
        cells.remarks = makeCell(getVal(rawInput.overrides, scopeKey, `sf3.${l.id}.rem`, remarkDefault), scopeKey, `sf3.${l.id}.rem`, `Z${r}`);
        return { id: `sf3_${l.id}`, rowKind: 'data', cells };
      });

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [
        {
          id: 'sf3_books',
          title: 'TEXTBOOKS & LEARNING MATERIALS ISSUED AND RETURNED',
          columns,
          rows: [
            ...buildBookRows(males, 11),
            { id: 'sf3_m_tot', rowKind: 'subtotal', cells: { no: { value: '' }, name: { value: `< TOTAL MALE LEARNERS: ${males.length}` } } },
            ...buildBookRows(females, 12 + males.length),
            { id: 'sf3_f_tot', rowKind: 'subtotal', cells: { no: { value: '' }, name: { value: `< TOTAL FEMALE LEARNERS: ${females.length}` } } },
            { id: 'sf3_all_tot', rowKind: 'total', cells: { no: { value: '' }, name: { value: `< TOTAL BOOKS LOGGED: ${rawInput.booksIssued.length}` } } },
          ],
        },
      ],
      summaryTables: [
        {
          id: 'sf3_sum',
          title: 'BOOK INVENTORY SUMMARY',
          headers: ['Status', 'Total Copies'],
          rows: [
            { label: 'Currently Issued (Out)', values: [rawInput.booksIssued.filter((b) => b.status === 'Issued').length] },
            { label: 'Returned', values: [rawInput.booksIssued.filter((b) => b.status === 'Returned').length] },
            { label: 'Total Records', values: [rawInput.booksIssued.length], isTotal: true },
          ],
        },
      ],
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Prepared by:',
        resolveAdviser(rawInput.learners, rawInput.personnel, rawInput.gradeLevel, rawInput.section),
        'Class Adviser / Property Custodian',
      ),
      legendNotes: [
        'DepEd Return Codes: FM - Force Majeure | TDO - Transferred/Dropped Out | NEG - Negligence (Lost/Damaged)',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF4: MONTHLY LEARNER'S MOVEMENT AND ATTENDANCE
  // =========================================================================
  if (rawInput.formType === 'SF4') {
    const monthVal = getVal(rawInput.overrides, scopeKey, 'meta.month', formatMonthLabel(rawInput.month));
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, [
      { key: `${scopeKey}::meta.month`, label: 'Report for the Month of', value: monthVal, cellRef: 'V5', required: true, editable: true },
    ]);

    const columns: DepEdColumnDef[] = [
      { key: 'grade', label: 'GRADE / YEAR LEVEL', align: 'left', excelWidth: 16 },
      { key: 'section', label: 'SECTION', align: 'left', excelWidth: 15 },
      { key: 'adviser', label: 'NAME OF ADVISER', align: 'left', excelWidth: 24 },
      { key: 'regM', label: 'M', groupLabel: 'REGISTERED LEARNERS', align: 'center', excelWidth: 6, mono: true },
      { key: 'regF', label: 'F', groupLabel: 'REGISTERED LEARNERS', align: 'center', excelWidth: 6, mono: true },
      { key: 'regT', label: 'T', groupLabel: 'REGISTERED LEARNERS', align: 'center', excelWidth: 6, mono: true },
      { key: 'adaM', label: 'Daily Avg (M)', groupLabel: 'ATTENDANCE', align: 'center', excelWidth: 10, mono: true },
      { key: 'adaF', label: 'Daily Avg (F)', groupLabel: 'ATTENDANCE', align: 'center', excelWidth: 10, mono: true },
      { key: 'adaT', label: 'Daily Avg (T)', groupLabel: 'ATTENDANCE', align: 'center', excelWidth: 10, mono: true },
      { key: 'pctT', label: '% for Month', groupLabel: 'ATTENDANCE', align: 'center', excelWidth: 10, mono: true },
      { key: 'drpM', label: 'M', groupLabel: 'DROPPED OUT (End of Month)', align: 'center', excelWidth: 6, mono: true },
      { key: 'drpF', label: 'F', groupLabel: 'DROPPED OUT (End of Month)', align: 'center', excelWidth: 6, mono: true },
      { key: 'drpT', label: 'T', groupLabel: 'DROPPED OUT (End of Month)', align: 'center', excelWidth: 6, mono: true },
      { key: 'toM', label: 'M', groupLabel: 'TRANSFERRED OUT', align: 'center', excelWidth: 6, mono: true },
      { key: 'toF', label: 'F', groupLabel: 'TRANSFERRED OUT', align: 'center', excelWidth: 6, mono: true },
      { key: 'toT', label: 'T', groupLabel: 'TRANSFERRED OUT', align: 'center', excelWidth: 6, mono: true },
      { key: 'tiM', label: 'M', groupLabel: 'TRANSFERRED IN', align: 'center', excelWidth: 6, mono: true },
      { key: 'tiF', label: 'F', groupLabel: 'TRANSFERRED IN', align: 'center', excelWidth: 6, mono: true },
      { key: 'tiT', label: 'T', groupLabel: 'TRANSFERRED IN', align: 'center', excelWidth: 6, mono: true },
    ];

    const classMap = new Map<string, Learner[]>();
    rawInput.learners.forEach((l) => {
      const key = `${l.gradeLevel}|||${l.section || 'Unassigned'}`;
      const list = classMap.get(key) ?? [];
      list.push(l);
      classMap.set(key, list);
    });

    const sortedClasses = Array.from(classMap.entries()).sort((a, b) => {
      const [gA, sA] = a[0].split('|||');
      const [gB, sB] = b[0].split('|||');
      const iA = GRADE_LEVELS.indexOf(gA as (typeof GRADE_LEVELS)[number]);
      const iB = GRADE_LEVELS.indexOf(gB as (typeof GRADE_LEVELS)[number]);
      if (iA !== iB) return iA - iB;
      return sA.localeCompare(sB);
    });

    let sumRegM = 0, sumRegF = 0, sumDrpM = 0, sumDrpF = 0, sumToM = 0, sumToF = 0;

    const rows: DepEdTableRow[] = sortedClasses.map(([key, list], idx) => {
      const r = 11 + idx;
      const [grade, section] = key.split('|||');
      const adviser = getVal(
        rawInput.overrides,
        scopeKey,
        `sf4.${key}.adv`,
        resolveAdviser(list, rawInput.personnel, grade, section),
      );
      if (!adviser.trim()) {
        pushFlag(flags, scopeKey, 'required', `${grade} - ${section}`, 'Adviser Name', `C${r}`, 'Missing class adviser for this section.', `sf4.${key}.adv`);
      }

      const mList = list.filter((l) => l.gender === 'Male');
      const fList = list.filter((l) => l.gender === 'Female');
      const idsM = new Set(mList.map((l) => l.id));
      const idsF = new Set(fList.map((l) => l.id));

      const monthLogs = rawInput.attendance.filter((a) => a.month === rawInput.month && (idsM.has(a.learnerId) || idsF.has(a.learnerId)));
      const schoolDays = new Set(monthLogs.map((a) => a.date)).size;
      if (schoolDays === 0) {
        pushFlag(flags, scopeKey, 'recommended', `${grade} - ${section}`, `Attendance (${rawInput.month})`, `G${r}:J${r}`, `No attendance logs encoded for ${monthVal}.`);
      }

      const presM = monthLogs.filter((a) => idsM.has(a.learnerId) && (a.status === 'Present' || a.status === 'Late')).length;
      const presF = monthLogs.filter((a) => idsF.has(a.learnerId) && (a.status === 'Present' || a.status === 'Late')).length;
      const adaM = schoolDays > 0 ? (presM / schoolDays).toFixed(1) : '0.0';
      const adaF = schoolDays > 0 ? (presF / schoolDays).toFixed(1) : '0.0';
      const adaT = schoolDays > 0 ? ((presM + presF) / schoolDays).toFixed(1) : '0.0';
      const pctT = schoolDays > 0 && list.length > 0 ? `${Math.round(((presM + presF) / (list.length * schoolDays)) * 100)}%` : '—';

      const drpM = mList.filter((l) => l.enrollmentStatus === 'Dropped').length;
      const drpF = fList.filter((l) => l.enrollmentStatus === 'Dropped').length;
      const toM = mList.filter((l) => l.enrollmentStatus === 'Transferred Out').length;
      const toF = fList.filter((l) => l.enrollmentStatus === 'Transferred Out').length;
      const tiM = Number(getVal(rawInput.overrides, scopeKey, `sf4.${key}.tiM`, '0')) || 0;
      const tiF = Number(getVal(rawInput.overrides, scopeKey, `sf4.${key}.tiF`, '0')) || 0;

      sumRegM += mList.length;
      sumRegF += fList.length;
      sumDrpM += drpM;
      sumDrpF += drpF;
      sumToM += toM;
      sumToF += toF;

      return {
        id: `sf4_${key}`,
        rowKind: 'data',
        cells: {
          grade: { value: grade, align: 'left' },
          section: { value: section, align: 'left' },
          adviser: makeCell(adviser, scopeKey, `sf4.${key}.adv`, `C${r}`, { required: true }),
          regM: { value: String(mList.length), align: 'center', mono: true },
          regF: { value: String(fList.length), align: 'center', mono: true },
          regT: { value: String(list.length), align: 'center', mono: true },
          adaM: { value: adaM, align: 'center', mono: true },
          adaF: { value: adaF, align: 'center', mono: true },
          adaT: { value: adaT, align: 'center', mono: true },
          pctT: { value: pctT, align: 'center', mono: true },
          drpM: { value: String(drpM), align: 'center', mono: true },
          drpF: { value: String(drpF), align: 'center', mono: true },
          drpT: { value: String(drpM + drpF), align: 'center', mono: true },
          toM: { value: String(toM), align: 'center', mono: true },
          toF: { value: String(toF), align: 'center', mono: true },
          toT: { value: String(toM + toF), align: 'center', mono: true },
          tiM: makeCell(String(tiM), scopeKey, `sf4.${key}.tiM`, `Q${r}`, { align: 'center', mono: true, inputType: 'number' }),
          tiF: makeCell(String(tiF), scopeKey, `sf4.${key}.tiF`, `R${r}`, { align: 'center', mono: true, inputType: 'number' }),
          tiT: { value: String(tiM + tiF), align: 'center', mono: true },
        },
      };
    });

    rows.push({
      id: 'sf4_school_total',
      rowKind: 'total',
      cells: {
        grade: { value: 'SCHOOL TOTAL', align: 'left' },
        section: { value: `${sortedClasses.length} sections` },
        adviser: { value: '' },
        regM: { value: String(sumRegM), align: 'center', mono: true },
        regF: { value: String(sumRegF), align: 'center', mono: true },
        regT: { value: String(sumRegM + sumRegF), align: 'center', mono: true },
        adaM: { value: '—', align: 'center' },
        adaF: { value: '—', align: 'center' },
        adaT: { value: '—', align: 'center' },
        pctT: { value: '—', align: 'center' },
        drpM: { value: String(sumDrpM), align: 'center', mono: true },
        drpF: { value: String(sumDrpF), align: 'center', mono: true },
        drpT: { value: String(sumDrpM + sumDrpF), align: 'center', mono: true },
        toM: { value: String(sumToM), align: 'center', mono: true },
        toF: { value: String(sumToF), align: 'center', mono: true },
        toT: { value: String(sumToM + sumToF), align: 'center', mono: true },
        tiM: { value: '0', align: 'center', mono: true },
        tiF: { value: '0', align: 'center', mono: true },
        tiT: { value: '0', align: 'center', mono: true },
      },
    });

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [
        {
          id: 'sf4_movement',
          title: `MONTHLY LEARNER MOVEMENT & ATTENDANCE — ${monthVal.toUpperCase()}`,
          columns,
          rows,
        },
      ],
      summaryTables: [],
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Prepared by:',
        input.schoolSettings.schoolHeadName,
        'School Head / Designated Registrar',
        'Certified Correct:',
      ),
      legendNotes: [
        'M = Male, F = Female, T = Total. Transferred In counts may be edited inline if learners entered mid-month.',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF5: REPORT ON PROMOTION AND LEARNING PROGRESS & ACHIEVEMENT
  // =========================================================================
  if (rawInput.formType === 'SF5') {
    const currVal = getVal(
      rawInput.overrides,
      scopeKey,
      'meta.curriculum',
      rawInput.learners[0]?.curriculum || 'K to 12 Basic Education Curriculum',
    );
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, [
      { key: `${scopeKey}::meta.curriculum`, label: 'Curriculum', value: currVal, cellRef: 'E8', required: true, editable: true },
    ]);

    const columns: DepEdColumnDef[] = [
      { key: 'lrn', label: 'LRN', align: 'center', excelWidth: 16, mono: true },
      { key: 'name', label: "LEARNER'S NAME (Last Name, First Name, Middle Name)", align: 'left', excelWidth: 32 },
      { key: 'genAvg', label: 'GENERAL AVERAGE (Numerical)', align: 'center', excelWidth: 16, mono: true },
      { key: 'actionTaken', label: 'ACTION TAKEN: PROMOTED, CONDITIONAL, or RETAINED', align: 'center', excelWidth: 22 },
      { key: 'didNotMeet', label: 'Did Not Meet Expectations of the Following Learning Area/s as of end of current School Year', align: 'left', excelWidth: 38 },
    ];

    const males = sortByName(rawInput.learners.filter((l) => l.gender === 'Male'));
    const females = sortByName(rawInput.learners.filter((l) => l.gender === 'Female'));

    const stats = {
      promoted: { m: 0, f: 0 },
      conditional: { m: 0, f: 0 },
      retained: { m: 0, f: 0 },
      below75: { m: 0, f: 0 },
      fair75_79: { m: 0, f: 0 },
      sat80_84: { m: 0, f: 0 },
      vs85_89: { m: 0, f: 0 },
      out90_100: { m: 0, f: 0 },
    };

    const buildSf5Rows = (group: Learner[], isMale: boolean, startRow: number): DepEdTableRow[] =>
      group.map((l, idx) => {
        const r = startRow + idx;
        const label = formatLastFirstMiddle(l);
        const lGrades = rawInput.grades.filter((g) => g.learnerId === l.id && g.schoolYear === rawInput.schoolYear);
        const completeFinals = lGrades.map((g) => g.finalRating).filter((v): v is number => typeof v === 'number');
        const computedAvg =
          lGrades.length > 0 && completeFinals.length === lGrades.length
            ? (completeFinals.reduce((a, b) => a + b, 0) / completeFinals.length).toFixed(2)
            : '';
        const failedSubjects = lGrades
          .filter((g) => g.finalRating !== null && g.finalRating < 75)
          .map((g) => g.subject)
          .join(', ');

        const defaultAction =
          computedAvg === ''
            ? ''
            : failedSubjects && Number(computedAvg) >= 75
              ? 'CONDITIONAL'
              : Number(computedAvg) >= 75 && !failedSubjects
                ? 'PROMOTED'
                : 'RETAINED';

        const avgVal = getVal(rawInput.overrides, scopeKey, `sf5.${l.id}.avg`, computedAvg);
        const actVal = getVal(rawInput.overrides, scopeKey, `sf5.${l.id}.act`, defaultAction);
        const failVal = getVal(rawInput.overrides, scopeKey, `sf5.${l.id}.fail`, failedSubjects);

        if (!avgVal.trim()) {
          pushFlag(flags, scopeKey, 'required', label, 'General Average', `C${r}`, 'Incomplete subject grades — encode Q1–Q4 grades in Grade Center to compute General Average.', `sf5.${l.id}.avg`);
        }
        if (!actVal.trim()) {
          pushFlag(flags, scopeKey, 'required', label, 'Action Taken', `D${r}`, 'Promotion action cannot be finalized until grades are complete.', `sf5.${l.id}.act`);
        }

        const k = isMale ? 'm' : 'f';
        if (actVal === 'PROMOTED') stats.promoted[k]++;
        else if (actVal === 'CONDITIONAL') stats.conditional[k]++;
        else if (actVal === 'RETAINED') stats.retained[k]++;

        const numAvg = Number(avgVal);
        if (avgVal.trim() && !Number.isNaN(numAvg)) {
          if (numAvg < 75) stats.below75[k]++;
          else if (numAvg < 80) stats.fair75_79[k]++;
          else if (numAvg < 85) stats.sat80_84[k]++;
          else if (numAvg < 90) stats.vs85_89[k]++;
          else stats.out90_100[k]++;
        }

        return {
          id: `sf5_${l.id}`,
          rowKind: 'data',
          cells: {
            lrn: { value: l.lrn, align: 'center', mono: true },
            name: { value: label, align: 'left' },
            genAvg: makeCell(avgVal, scopeKey, `sf5.${l.id}.avg`, `C${r}`, { required: true, align: 'center', mono: true }),
            actionTaken: makeCell(actVal, scopeKey, `sf5.${l.id}.act`, `D${r}`, {
              required: true,
              align: 'center',
              inputType: 'select',
              options: ['', 'PROMOTED', 'CONDITIONAL', 'RETAINED'],
            }),
            didNotMeet: makeCell(failVal, scopeKey, `sf5.${l.id}.fail`, `E${r}`),
          },
        };
      });

    const mRows = buildSf5Rows(males, true, 11);
    const fRows = buildSf5Rows(females, false, 12 + males.length);

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [
        {
          id: 'sf5_promotion',
          title: 'PROMOTION & LEARNING PROGRESS LIST',
          columns,
          rows: [
            ...mRows,
            { id: 'sf5_m_sub', rowKind: 'subtotal', cells: { lrn: { value: '' }, name: { value: `< TOTAL MALE: ${males.length}` } } },
            ...fRows,
            { id: 'sf5_f_sub', rowKind: 'subtotal', cells: { lrn: { value: '' }, name: { value: `< TOTAL FEMALE: ${females.length}` } } },
            { id: 'sf5_tot', rowKind: 'total', cells: { lrn: { value: '' }, name: { value: `< COMBINED LEARNERS: ${males.length + females.length}` } } },
          ],
        },
      ],
      summaryTables: [
        {
          id: 'sf5_action_summary',
          title: 'SUMMARY TABLE — ACTION TAKEN',
          headers: ['Status', 'MALE', 'FEMALE', 'TOTAL'],
          rows: [
            { label: 'PROMOTED', values: [stats.promoted.m, stats.promoted.f, stats.promoted.m + stats.promoted.f] },
            { label: 'CONDITIONALLY PROMOTED', values: [stats.conditional.m, stats.conditional.f, stats.conditional.m + stats.conditional.f] },
            { label: 'RETAINED', values: [stats.retained.m, stats.retained.f, stats.retained.m + stats.retained.f] },
          ],
        },
        {
          id: 'sf5_level_summary',
          title: 'LEARNING PROGRESS AND ACHIEVEMENT (Based on General Average)',
          headers: ['Descriptors & Grading Scale', 'MALE', 'FEMALE', 'TOTAL'],
          rows: [
            { label: 'Did Not Meet Expectations (74 and below)', values: [stats.below75.m, stats.below75.f, stats.below75.m + stats.below75.f] },
            { label: 'Fairly Satisfactory (75–79)', values: [stats.fair75_79.m, stats.fair75_79.f, stats.fair75_79.m + stats.fair75_79.f] },
            { label: 'Satisfactory (80–84)', values: [stats.sat80_84.m, stats.sat80_84.f, stats.sat80_84.m + stats.sat80_84.f] },
            { label: 'Very Satisfactory (85–89)', values: [stats.vs85_89.m, stats.vs85_89.f, stats.vs85_89.m + stats.vs85_89.f] },
            { label: 'Outstanding (90–100)', values: [stats.out90_100.m, stats.out90_100.f, stats.out90_100.m + stats.out90_100.f] },
          ],
        },
      ],
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'PREPARED BY:',
        resolveAdviser(rawInput.learners, rawInput.personnel, rawInput.gradeLevel, rawInput.section),
        'Class Adviser',
        'CERTIFIED CORRECT & SUBMITTED:',
      ),
      legendNotes: [
        'Official DepEd Order 8, s. 2015 promotion rule: Final Rating >= 75 in all learning areas = PROMOTED; failed 1–2 learning areas = CONDITIONAL; failed 3+ = RETAINED.',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF6: SUMMARIZED REPORT ON PROMOTION AND LEARNING PROGRESS & ACHIEVEMENT
  // =========================================================================
  if (rawInput.formType === 'SF6') {
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, []);
    const activeGrades = GRADE_LEVELS.filter((g) => rawInput.learners.some((l) => l.gradeLevel === g));
    const displayGrades = activeGrades.length > 0 ? activeGrades : [...GRADE_LEVELS];

    const columns: DepEdColumnDef[] = [
      { key: 'metric', label: 'SUMMARY TABLE', align: 'left', excelWidth: 36 },
      ...displayGrades.flatMap((g) => [
        { key: `${g}_M`, label: 'M', groupLabel: g.toUpperCase(), align: 'center' as const, excelWidth: 6, mono: true },
        { key: `${g}_F`, label: 'F', groupLabel: g.toUpperCase(), align: 'center' as const, excelWidth: 6, mono: true },
        { key: `${g}_T`, label: 'T', groupLabel: g.toUpperCase(), align: 'center' as const, excelWidth: 6, mono: true },
      ]),
      { key: 'ALL_M', label: 'M', groupLabel: 'TOTAL', align: 'center', excelWidth: 7, mono: true },
      { key: 'ALL_F', label: 'F', groupLabel: 'TOTAL', align: 'center', excelWidth: 7, mono: true },
      { key: 'ALL_T', label: 'T', groupLabel: 'TOTAL', align: 'center', excelWidth: 7, mono: true },
    ];

    const bucketMetrics = [
      { key: 'PROMOTED', label: 'PROMOTED' },
      { key: 'CONDITIONAL', label: 'CONDITIONALLY PROMOTED' },
      { label: 'RETAINED', key: 'RETAINED' },
      { key: 'BELOW75', label: 'Did Not Meet Expectations (74 & below)' },
      { key: 'FAIR', label: 'Fairly Satisfactory (75–79)' },
      { key: 'SAT', label: 'Satisfactory (80–84)' },
      { key: 'VS', label: 'Very Satisfactory (85–89)' },
      { key: 'OUT', label: 'Outstanding (90–100)' },
    ];

    const counts: Record<string, Record<string, { m: number; f: number }>> = {};
    bucketMetrics.forEach((bm) => {
      counts[bm.key] = {};
      displayGrades.forEach((g) => (counts[bm.key][g] = { m: 0, f: 0 }));
    });

    rawInput.learners.forEach((l) => {
      const lGrades = rawInput.grades.filter((g) => g.learnerId === l.id && g.schoolYear === rawInput.schoolYear);
      const completeFinals = lGrades.map((g) => g.finalRating).filter((v): v is number => typeof v === 'number');
      if (lGrades.length === 0 || completeFinals.length !== lGrades.length) {
        return;
      }
      const avg = completeFinals.reduce((a, b) => a + b, 0) / completeFinals.length;
      const failedCount = lGrades.filter((g) => (g.finalRating ?? 0) < 75).length;
      const sex = l.gender === 'Male' ? 'm' : 'f';
      const gKey = l.gradeLevel;
      if (!counts.PROMOTED[gKey]) return;

      if (failedCount === 0 && avg >= 75) counts.PROMOTED[gKey][sex]++;
      else if (failedCount <= 2 && avg >= 75) counts.CONDITIONAL[gKey][sex]++;
      else counts.RETAINED[gKey][sex]++;

      if (avg < 75) counts.BELOW75[gKey][sex]++;
      else if (avg < 80) counts.FAIR[gKey][sex]++;
      else if (avg < 85) counts.SAT[gKey][sex]++;
      else if (avg < 90) counts.VS[gKey][sex]++;
      else counts.OUT[gKey][sex]++;
    });

    displayGrades.forEach((g) => {
      const hasLearners = rawInput.learners.some((l) => l.gradeLevel === g);
      const hasComplete = rawInput.learners.some((l) => {
        if (l.gradeLevel !== g) return false;
        const lg = rawInput.grades.filter((gr) => gr.learnerId === l.id && gr.schoolYear === rawInput.schoolYear);
        return lg.length > 0 && lg.every((gr) => gr.finalRating !== null);
      });
      if (hasLearners && !hasComplete) {
        pushFlag(flags, scopeKey, 'recommended', g, 'Final Promotion Grades', g, `Learners in ${g} do not yet have complete final ratings for SY ${rawInput.schoolYear}.`);
      }
    });

    const rows: DepEdTableRow[] = bucketMetrics.map((bm) => {
      const cells: Record<string, DepEdCellData> = {
        metric: { value: bm.label, align: 'left' },
      };
      let allM = 0;
      let allF = 0;
      displayGrades.forEach((g) => {
        const pair = counts[bm.key][g];
        allM += pair.m;
        allF += pair.f;
        cells[`${g}_M`] = { value: String(pair.m), align: 'center', mono: true };
        cells[`${g}_F`] = { value: String(pair.f), align: 'center', mono: true };
        cells[`${g}_T`] = { value: String(pair.m + pair.f), align: 'center', mono: true };
      });
      cells.ALL_M = { value: String(allM), align: 'center', mono: true };
      cells.ALL_F = { value: String(allF), align: 'center', mono: true };
      cells.ALL_T = { value: String(allM + allF), align: 'center', mono: true };
      return { id: `sf6_${bm.key}`, rowKind: 'data', cells };
    });

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [
        {
          id: 'sf6_matrix',
          title: `SCHOOL-WIDE SUMMARY OF PROMOTION & LEARNING ACHIEVEMENT (SY ${rawInput.schoolYear})`,
          columns,
          rows,
        },
      ],
      summaryTables: [],
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Prepared and Submitted by:',
        input.schoolSettings.schoolHeadName,
        'School Head',
        'Reviewed & Validated by:',
      ),
      legendNotes: [
        'Automatically computed from completed learner subject grades across every grade level in the selected school year.',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF7: SCHOOL PERSONNEL ASSIGNMENT LIST AND BASIC PROFILE
  // =========================================================================
  if (rawInput.formType === 'SF7') {
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, []);
    const columns: DepEdColumnDef[] = [
      { key: 'empNo', label: 'Employee No. (or TIN)', align: 'center', excelWidth: 16, mono: true },
      { key: 'name', label: 'Name of School Personnel (Last, First, Middle)', align: 'left', excelWidth: 28 },
      { key: 'sex', label: 'Sex (M/F)', align: 'center', excelWidth: 9 },
      { key: 'fundSource', label: 'Fund Source', align: 'center', excelWidth: 14 },
      { key: 'position', label: 'Position / Designation', align: 'left', excelWidth: 22 },
      { key: 'appointment', label: 'Nature of Appointment / Employment Status', align: 'center', excelWidth: 18 },
      { key: 'degree', label: 'Educational Attainment (Degree / Major)', align: 'left', excelWidth: 24 },
      { key: 'assignment', label: 'Subject Taught / Advisory Grade & Section', align: 'left', excelWidth: 26 },
      { key: 'minutes', label: 'Total Actual Teaching Minutes / Week', align: 'center', excelWidth: 14, mono: true },
      { key: 'remarks', label: 'REMARKS', align: 'left', excelWidth: 18 },
    ];

    const sortedStaff = [...rawInput.personnel].sort((a, b) => a.fullName.localeCompare(b.fullName));
    if (sortedStaff.length === 0) {
      pushFlag(flags, scopeKey, 'required', 'School Personnel', 'Staff Directory', 'A11', 'No personnel records found. Add staff in Admin > Personnel.');
    }

    const rows: DepEdTableRow[] = sortedStaff.map((p, idx) => {
      const r = 11 + idx;
      const empNo = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.emp`, p.employeeId || '');
      const sex = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.sex`, '');
      const fund = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.fund`, '');
      const pos = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.pos`, p.position || '');
      const appt = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.appt`, '');
      const deg = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.deg`, '');
      const assignDefault = [p.department, p.assignedGrade, p.assignedSection].filter(Boolean).join(' · ');
      const assign = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.assign`, assignDefault);
      const mins = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.mins`, '');
      const rem = getVal(rawInput.overrides, scopeKey, `sf7.${p.id}.rem`, p.status || '');

      if (!empNo.trim()) {
        pushFlag(flags, scopeKey, 'required', p.fullName, 'Employee No.', `A${r}`, 'Employee ID is missing.', `sf7.${p.id}.emp`);
      }
      if (!sex.trim()) {
        pushFlag(flags, scopeKey, 'recommended', p.fullName, 'Sex (M/F)', `C${r}`, 'Sex is not stored in personnel record.', `sf7.${p.id}.sex`);
      }
      if (!fund.trim()) {
        pushFlag(flags, scopeKey, 'recommended', p.fullName, 'Fund Source', `D${r}`, 'Fund source (e.g., National / Local / Private) is missing.', `sf7.${p.id}.fund`);
      }
      if (!appt.trim()) {
        pushFlag(flags, scopeKey, 'recommended', p.fullName, 'Nature of Appointment', `F${r}`, 'Employment status (Permanent / Probationary / Contractual) not set.', `sf7.${p.id}.appt`);
      }
      if (!deg.trim()) {
        pushFlag(flags, scopeKey, 'recommended', p.fullName, 'Educational Attainment', `G${r}`, 'Degree / Major is missing.', `sf7.${p.id}.deg`);
      }

      return {
        id: `sf7_${p.id}`,
        rowKind: 'data',
        cells: {
          empNo: makeCell(empNo, scopeKey, `sf7.${p.id}.emp`, `A${r}`, { required: true, align: 'center', mono: true }),
          name: { value: p.fullName, align: 'left' },
          sex: makeCell(sex, scopeKey, `sf7.${p.id}.sex`, `C${r}`, { align: 'center', inputType: 'select', options: ['', 'M', 'F'] }),
          fundSource: makeCell(fund, scopeKey, `sf7.${p.id}.fund`, `D${r}`, { align: 'center' }),
          position: makeCell(pos, scopeKey, `sf7.${p.id}.pos`, `E${r}`, { required: true }),
          appointment: makeCell(appt, scopeKey, `sf7.${p.id}.appt`, `F${r}`, { align: 'center' }),
          degree: makeCell(deg, scopeKey, `sf7.${p.id}.deg`, `G${r}`),
          assignment: makeCell(assign, scopeKey, `sf7.${p.id}.assign`, `H${r}`),
          minutes: makeCell(mins, scopeKey, `sf7.${p.id}.mins`, `I${r}`, { align: 'center', mono: true, inputType: 'number' }),
          remarks: makeCell(rem, scopeKey, `sf7.${p.id}.rem`, `J${r}`),
        },
      };
    });

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [
        {
          id: 'sf7_staff',
          title: 'TEACHING & NON-TEACHING PERSONNEL ASSIGNMENT LIST',
          columns,
          rows,
        },
      ],
      summaryTables: [
        {
          id: 'sf7_sum',
          title: 'PERSONNEL SUMMARY BY CATEGORY',
          headers: ['Category', 'Count'],
          rows: [
            { label: 'Teaching Personnel', values: [sortedStaff.filter((p) => p.category === 'Teaching').length] },
            { label: 'Non-Teaching Personnel', values: [sortedStaff.filter((p) => p.category === 'Non-Teaching').length] },
            { label: 'Total School Personnel', values: [sortedStaff.length], isTotal: true },
          ],
        },
      ],
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Prepared & Certified Correct by:',
        input.schoolSettings.schoolHeadName,
        'School Head',
        'Verified by:',
      ),
      legendNotes: [
        'Click any highlighted cell to fill DepEd profile fields (Sex, Fund Source, Nature of Appointment, Degree, Weekly Minutes) before downloading.',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF8: LEARNER'S BASIC HEALTH AND NUTRITION REPORT
  // =========================================================================
  if (rawInput.formType === 'SF8') {
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, []);
    const columns: DepEdColumnDef[] = [
      { key: 'no', label: 'No.', align: 'center', excelWidth: 5, mono: true },
      { key: 'lrn', label: 'LRN', align: 'center', excelWidth: 16, mono: true },
      { key: 'name', label: "Learner's Name (Last Name, First Name, Name Extension, Middle Name)", align: 'left', excelWidth: 30 },
      { key: 'birthdate', label: 'Birthdate (MM/DD/YYYY)', align: 'center', excelWidth: 14, mono: true },
      { key: 'age', label: 'Age', align: 'center', excelWidth: 7, mono: true },
      { key: 'weight', label: 'Weight (kg)', align: 'center', excelWidth: 11, mono: true },
      { key: 'heightM', label: 'Height (m)', align: 'center', excelWidth: 11, mono: true },
      { key: 'heightSq', label: 'Height² (m²)', align: 'center', excelWidth: 12, mono: true },
      { key: 'bmi', label: 'BMI (kg/m²)', groupLabel: 'NUTRITIONAL STATUS', align: 'center', excelWidth: 12, mono: true },
      { key: 'bmiCat', label: 'BMI Category', groupLabel: 'NUTRITIONAL STATUS', align: 'center', excelWidth: 18 },
      { key: 'hfa', label: 'Height for Age (HFA)', align: 'center', excelWidth: 18 },
      { key: 'remarks', label: 'Remarks', align: 'left', excelWidth: 20 },
    ];

    const males = sortByName(rawInput.learners.filter((l) => l.gender === 'Male'));
    const females = sortByName(rawInput.learners.filter((l) => l.gender === 'Female'));

    const bmiCounts: Record<string, { m: number; f: number }> = {
      'Severely Wasted': { m: 0, f: 0 },
      Wasted: { m: 0, f: 0 },
      Normal: { m: 0, f: 0 },
      Overweight: { m: 0, f: 0 },
      Obese: { m: 0, f: 0 },
    };
    const hfaCounts: Record<string, { m: number; f: number }> = {
      'Severely Stunted': { m: 0, f: 0 },
      Stunted: { m: 0, f: 0 },
      Normal: { m: 0, f: 0 },
      Tall: { m: 0, f: 0 },
    };

    const buildSf8Rows = (group: Learner[], isMale: boolean, startRow: number): DepEdTableRow[] =>
      group.map((l, idx) => {
        const r = startRow + idx;
        const label = formatLastFirstMiddle(l);
        const h = rawInput.healthRecords.find((hr) => hr.learnerId === l.id);

        if (!h) {
          pushFlag(flags, scopeKey, 'required', label, 'Height & Weight Measurement', `F${r}:G${r}`, 'No health measurement recorded yet in Health & Nutrition module.');
        }

        const weightStr = h ? h.weightKg.toFixed(1) : '';
        const heightM = h ? h.heightCm / 100 : 0;
        const heightMStr = h ? heightM.toFixed(2) : '';
        const heightSqStr = h ? (heightM * heightM).toFixed(4) : '';
        const bmiStr = h ? h.bmi.toFixed(2) : '';
        const bmiCatStr = h ? h.bmiStatus : '';
        const hfaStr = h ? h.hfaStatus : '';

        const k = isMale ? 'm' : 'f';
        if (h && bmiCounts[h.bmiStatus]) bmiCounts[h.bmiStatus][k]++;
        if (h && hfaCounts[h.hfaStatus]) hfaCounts[h.hfaStatus][k]++;

        return {
          id: `sf8_${l.id}`,
          rowKind: 'data',
          cells: {
            no: { value: String(idx + 1), align: 'center', mono: true },
            lrn: { value: l.lrn, align: 'center', mono: true },
            name: { value: label, align: 'left' },
            birthdate: { value: formatDateMmDdYyyy(l.dateOfBirth), align: 'center', mono: true },
            age: { value: String(l.age || ''), align: 'center', mono: true },
            weight: { value: weightStr, align: 'center', mono: true, missing: !h },
            heightM: { value: heightMStr, align: 'center', mono: true, missing: !h },
            heightSq: { value: heightSqStr, align: 'center', mono: true, missing: !h },
            bmi: { value: bmiStr, align: 'center', mono: true, missing: !h },
            bmiCat: { value: bmiCatStr, align: 'center', missing: !h },
            hfa: { value: hfaStr, align: 'center', missing: !h },
            remarks: makeCell(
              getVal(rawInput.overrides, scopeKey, `sf8.${l.id}.rem`, h?.notes || ''),
              scopeKey,
              `sf8.${l.id}.rem`,
              `L${r}`,
            ),
          },
        };
      });

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [
        {
          id: 'sf8_health',
          title: 'BASELINE / ENDLINE HEALTH & NUTRITIONAL ASSESSMENT',
          columns,
          rows: [
            ...buildSf8Rows(males, true, 11),
            { id: 'sf8_m_sub', rowKind: 'subtotal', cells: { no: { value: '' }, name: { value: `< MALE TOTAL: ${males.length}` } } },
            ...buildSf8Rows(females, false, 12 + males.length),
            { id: 'sf8_f_sub', rowKind: 'subtotal', cells: { no: { value: '' }, name: { value: `< FEMALE TOTAL: ${females.length}` } } },
          ],
        },
      ],
      summaryTables: [
        {
          id: 'sf8_bmi_summary',
          title: 'SUMMARY TABLE — BODY MASS INDEX (BMI)',
          headers: ['Nutritional Status', 'Male', 'Female', 'Total'],
          rows: Object.entries(bmiCounts).map(([cat, c]) => ({
            label: cat,
            values: [c.m, c.f, c.m + c.f],
          })),
        },
        {
          id: 'sf8_hfa_summary',
          title: 'SUMMARY TABLE — HEIGHT FOR AGE (HFA)',
          headers: ['HFA Category', 'Male', 'Female', 'Total'],
          rows: Object.entries(hfaCounts).map(([cat, c]) => ({
            label: cat,
            values: [c.m, c.f, c.m + c.f],
          })),
        },
      ],
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Prepared by:',
        resolveAdviser(rawInput.learners, rawInput.personnel, rawInput.gradeLevel, rawInput.section),
        'Class Adviser / School Nurse',
      ),
      legendNotes: [
        'Height is converted to meters (cm / 100) per DepEd SF8 specification. Learners without measurements are flagged.',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF9: LEARNER'S PROGRESS REPORT CARD (DepEd Order 8, s. 2015)
  // =========================================================================
  if (rawInput.formType === 'SF9') {
    const learner = rawInput.activeLearner;
    const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, []);

    if (!learner) {
      pushFlag(flags, scopeKey, 'required', 'Learner Selection', 'Active Learner', 'Profile', 'No learner selected for SF9 generation.');
      return {
        spec,
        scopeKey,
        metadataBoxes,
        tableSections: [],
        summaryTables: [],
        signatories: buildSignatories(input, scopeKey, flags, 'Class Adviser:', '', 'Class Adviser', 'Approved:'),
        legendNotes: [],
        flags,
      };
    }

    const gradeNumMatch = learner.gradeLevel.match(/\d+/);
    const gNum = gradeNumMatch ? Number(gradeNumMatch[0]) : 0;
    const variant: 'ES' | 'JHS' | 'SHS' = gNum >= 11 ? 'SHS' : gNum >= 7 ? 'JHS' : 'ES';

    const lGrades = rawInput.grades
      .filter((g) => g.learnerId === learner.id && g.schoolYear === rawInput.schoolYear)
      .sort((a, b) => a.subject.localeCompare(b.subject));

    if (lGrades.length === 0) {
      pushFlag(flags, scopeKey, 'required', learner.fullName, 'Learning Area Grades', 'Grades Table', `No subject grades encoded for SY ${rawInput.schoolYear}.`);
    } else {
      lGrades.forEach((g) => {
        if (g.q1 === null || g.q2 === null || g.q3 === null || g.q4 === null) {
          pushFlag(flags, scopeKey, 'recommended', learner.fullName, `Grades (${g.subject})`, g.subject, `One or more quarterly grades (Q1–Q4) missing for ${g.subject}.`);
        }
      });
    }

    const finals = lGrades.map((g) => g.finalRating).filter((v): v is number => typeof v === 'number');
    const genAvg =
      lGrades.length > 0 && finals.length === lGrades.length
        ? (finals.reduce((a, b) => a + b, 0) / finals.length).toFixed(2)
        : '';

    const coreStatements: { coreValue: string; statement: string }[] = [
      { coreValue: '1. Maka-Diyos', statement: 'Expresses one’s spiritual beliefs while respecting the spiritual beliefs of others' },
      { coreValue: '1. Maka-Diyos', statement: 'Shows adherence to ethical principles by upholding truth' },
      { coreValue: '2. Makatao', statement: 'Is sensitive to individual, social, and cultural differences' },
      { coreValue: '2. Makatao', statement: 'Demonstrates contributions toward solidarity' },
      { coreValue: '3. Makakalikasan', statement: 'Cares for the environment and utilizes resources wisely, judiciously, and economically' },
      { coreValue: '4. Makabansa', statement: 'Demonstrates pride in being a Filipino; exercises the rights and responsibilities of a Filipino citizen' },
      { coreValue: '4. Makabansa', statement: 'Demonstrates appropriate behavior in carrying out activities in the school, community, and country' },
    ];

    const observedValues: DepEdSf9CoreValueRow[] = coreStatements.map((cs, idx) => {
      const q1k = `sf9.${learner.id}.ov.${idx}.q1`;
      const q2k = `sf9.${learner.id}.ov.${idx}.q2`;
      const q3k = `sf9.${learner.id}.ov.${idx}.q3`;
      const q4k = `sf9.${learner.id}.ov.${idx}.q4`;
      return {
        coreValue: cs.coreValue,
        statement: cs.statement,
        q1Key: `${scopeKey}::${q1k}`,
        q1: getVal(rawInput.overrides, scopeKey, q1k, ''),
        q2Key: `${scopeKey}::${q2k}`,
        q2: getVal(rawInput.overrides, scopeKey, q2k, ''),
        q3Key: `${scopeKey}::${q3k}`,
        q3: getVal(rawInput.overrides, scopeKey, q3k, ''),
        q4Key: `${scopeKey}::${q4k}`,
        q4: getVal(rawInput.overrides, scopeKey, q4k, ''),
      };
    });

    const anyObservedMissing = observedValues.some((ov) => !ov.q1 && !ov.q2 && !ov.q3 && !ov.q4);
    if (anyObservedMissing) {
      pushFlag(
        flags,
        scopeKey,
        'recommended',
        learner.fullName,
        'Observed Values (AO/SO/RO/NO)',
        'Core Values Grid',
        'Observed Values ratings are blank — mark AO, SO, RO, or NO directly inside the SF9 Core Values table if ready.',
      );
    }

    const syStartYear = Number(rawInput.schoolYear.split('-')[0]) || new Date().getFullYear();
    const schoolMonths = [
      { label: 'Jun', key: `${syStartYear}-06` },
      { label: 'Jul', key: `${syStartYear}-07` },
      { label: 'Aug', key: `${syStartYear}-08` },
      { label: 'Sep', key: `${syStartYear}-09` },
      { label: 'Oct', key: `${syStartYear}-10` },
      { label: 'Nov', key: `${syStartYear}-11` },
      { label: 'Dec', key: `${syStartYear}-12` },
      { label: 'Jan', key: `${syStartYear + 1}-01` },
      { label: 'Feb', key: `${syStartYear + 1}-02` },
      { label: 'Mar', key: `${syStartYear + 1}-03` },
      { label: 'Apr', key: `${syStartYear + 1}-04` },
      { label: 'May', key: `${syStartYear + 1}-05` },
    ];

    const lAtt = rawInput.attendance.filter((a) => a.learnerId === learner.id && a.schoolYear === rawInput.schoolYear);
    let totalSchoolDays = 0;
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalTardy = 0;

    const monthlyAttendance = schoolMonths.map((sm) => {
      const mLogs = lAtt.filter((a) => a.month === sm.key);
      const schoolDays = mLogs.length;
      const daysPresent = mLogs.filter((a) => a.status === 'Present' || a.status === 'Late').length;
      const daysAbsent = mLogs.filter((a) => a.status === 'Absent').length;
      const daysTardy = mLogs.filter((a) => a.status === 'Late').length;
      totalSchoolDays += schoolDays;
      totalPresent += daysPresent;
      totalAbsent += daysAbsent;
      totalTardy += daysTardy;
      return { monthLabel: sm.label, monthKey: sm.key, schoolDays, daysPresent, daysAbsent, daysTardy };
    });

    const adviserRemarksKey = `sf9.${learner.id}.remarks`;
    const adviserRemarks = getVal(rawInput.overrides, scopeKey, adviserRemarksKey, '');
    if (!adviserRemarks.trim()) {
      pushFlag(flags, scopeKey, 'recommended', learner.fullName, 'Adviser Remarks', 'Remarks Box', 'Adviser narrative remark is blank (left blank so nothing is fabricated).', adviserRemarksKey);
    }

    if (!learner.adviserName?.trim()) {
      pushFlag(flags, scopeKey, 'required', learner.fullName, 'Class Adviser', 'Adviser Field', 'Class Adviser is missing in learner profile.', 'sig.preparedBy');
    }

    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [],
      summaryTables: [],
      sf9Card: {
        variant,
        learnerName: formatLastFirstMiddle(learner),
        lrn: learner.lrn,
        age: String(learner.age || ''),
        sex: learner.gender,
        grade: learner.gradeLevel,
        section: learner.section,
        schoolYear: rawInput.schoolYear,
        trackStrand: variant === 'SHS' ? learner.trackStrand : learner.curriculum || '',
        adviserName: learner.adviserName || '',
        gradeRows: lGrades.map((g) => ({
          id: g.id,
          subject: g.subject,
          q1: g.q1 !== null ? String(g.q1) : '',
          q2: g.q2 !== null ? String(g.q2) : '',
          q3: g.q3 !== null ? String(g.q3) : '',
          q4: g.q4 !== null ? String(g.q4) : '',
          finalRating: g.finalRating !== null ? g.finalRating.toFixed(1) : '',
          remarks: g.finalRating !== null ? g.remarks : '',
        })),
        generalAverage: genAvg,
        generalRemarks: genAvg ? (Number(genAvg) >= 75 ? 'Promoted' : 'Retained') : '',
        observedValues,
        monthlyAttendance,
        totalSchoolDays,
        totalPresent,
        totalAbsent,
        totalTardy,
        adviserRemarksKey: `${scopeKey}::${adviserRemarksKey}`,
        adviserRemarks,
        transferAdmittedToGradeKey: `${scopeKey}::sf9.${learner.id}.trGrade`,
        transferAdmittedToGrade: getVal(rawInput.overrides, scopeKey, `sf9.${learner.id}.trGrade`, ''),
        transferSectionKey: `${scopeKey}::sf9.${learner.id}.trSec`,
        transferSection: getVal(rawInput.overrides, scopeKey, `sf9.${learner.id}.trSec`, ''),
        transferEligibilityKey: `${scopeKey}::sf9.${learner.id}.trElig`,
        transferEligibility: getVal(rawInput.overrides, scopeKey, `sf9.${learner.id}.trElig`, ''),
      },
      signatories: buildSignatories(
        input,
        scopeKey,
        flags,
        'Teacher / Class Adviser:',
        learner.adviserName || '',
        'Class Adviser',
        'Approved:',
      ),
      legendNotes: [
        'Observed Values Marking: AO - Always Observed | SO - Sometimes Observed | RO - Rarely Observed | NO - Not Observed',
        'Grading Scale: Outstanding (90–100) Passed | Very Satisfactory (85–89) Passed | Satisfactory (80–84) Passed | Fairly Satisfactory (75–79) Passed | Did Not Meet Expectations (Below 75) Failed',
      ],
      flags,
    };
  }

  // =========================================================================
  // SF10: LEARNER'S PERMANENT ACADEMIC RECORD (FORM 137)
  // =========================================================================
  const learner = rawInput.activeLearner;
  const metadataBoxes = buildCommonMetaBoxes(input, scopeKey, flags, []);

  if (!learner) {
    pushFlag(flags, scopeKey, 'required', 'Learner Selection', 'Active Learner', 'Profile', 'No learner selected for SF10 Permanent Record.');
    return {
      spec,
      scopeKey,
      metadataBoxes,
      tableSections: [],
      summaryTables: [],
      signatories: buildSignatories(input, scopeKey, flags, 'Prepared by:', '', 'School Registrar', 'Certified Correct:'),
      legendNotes: [],
      flags,
    };
  }

  const gNumMatch = learner.gradeLevel.match(/\d+/);
  const gNum = gNumMatch ? Number(gNumMatch[0]) : 0;
  const variant: 'ES' | 'JHS' | 'SHS' = gNum >= 11 ? 'SHS' : gNum >= 7 ? 'JHS' : 'ES';

  const allLearnerGrades = rawInput.grades.filter((g) => g.learnerId === learner.id);
  const bySyGrade = new Map<string, GradeRecord[]>();
  allLearnerGrades.forEach((g) => {
    const key = `${g.schoolYear}|||${g.gradeLevel}|||${g.section}`;
    const list = bySyGrade.get(key) ?? [];
    list.push(g);
    bySyGrade.set(key, list);
  });

  if (bySyGrade.size === 0) {
    bySyGrade.set(`${learner.schoolYear}|||${learner.gradeLevel}|||${learner.section}`, []);
    pushFlag(flags, scopeKey, 'required', learner.fullName, 'Scholastic Record', 'Scholastic Table', 'No academic grades recorded in Grade Center for this learner.');
  }

  const scholasticBoxes: DepEdSf10ScholasticBox[] = Array.from(bySyGrade.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, gList]) => {
      const [sy, gr, sec] = key.split('|||');
      const finals = gList.map((g) => g.finalRating).filter((v): v is number => typeof v === 'number');
      const genAvg =
        gList.length > 0 && finals.length === gList.length
          ? (finals.reduce((a, b) => a + b, 0) / finals.length).toFixed(2)
          : '';
      return {
        id: `box_${key}`,
        school: rawInput.schoolSettings.schoolName,
        schoolId: rawInput.schoolSettings.schoolId,
        district: getVal(rawInput.overrides, scopeKey, 'meta.district', ''),
        division: rawInput.schoolSettings.division,
        region: rawInput.schoolSettings.region,
        classifiedGrade: gr,
        section: sec,
        schoolYear: sy,
        adviserName: learner.adviserName || '',
        trackStrand: variant === 'SHS' ? learner.trackStrand : '',
        rows: gList
          .sort((a, b) => a.subject.localeCompare(b.subject))
          .map((g) => ({
            subject: g.subject,
            q1: g.q1 !== null ? String(g.q1) : '',
            q2: g.q2 !== null ? String(g.q2) : '',
            q3: g.q3 !== null ? String(g.q3) : '',
            q4: g.q4 !== null ? String(g.q4) : '',
            finalRating: g.finalRating !== null ? g.finalRating.toFixed(1) : '',
            remarks: g.finalRating !== null ? g.remarks : '',
          })),
        generalAverage: genAvg,
        generalRemarks: genAvg ? (Number(genAvg) >= 75 ? 'Promoted' : 'Retained') : '',
        remedialRows: [],
      };
    });

  const eligComp = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.eligComp`, '');
  const eligAvg = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.eligAvg`, '');
  const eligSchool = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.eligSch`, '');
  const eligId = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.eligId`, '');
  const eligAddr = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.eligAddr`, '');
  const eligOther = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.eligOther`, '');
  const certGrade = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.certGrade`, '');
  const certDate = getVal(rawInput.overrides, scopeKey, `sf10.${learner.id}.certDate`, '');

  if (!eligSchool.trim() || !eligAvg.trim()) {
    pushFlag(
      flags,
      scopeKey,
      'recommended',
      learner.fullName,
      'Eligibility for Enrolment / Admission',
      'Eligibility Box',
      'Previous school / Admission eligibility details are blank — fill inline before finalizing SF10.',
      `sf10.${learner.id}.eligSch`,
    );
  }
  if (!certGrade.trim()) {
    pushFlag(
      flags,
      scopeKey,
      'recommended',
      learner.fullName,
      'Certification Admission Grade',
      'Certification Box',
      'Eligible grade level for admission in bottom Certification is blank.',
      `sf10.${learner.id}.certGrade`,
    );
  }

  return {
    spec,
    scopeKey,
    metadataBoxes,
    tableSections: [],
    summaryTables: [],
    sf10Record: {
      variant,
      lastName: learner.lastName || '',
      firstName: learner.firstName || '',
      extensionName: learner.extensionName || '',
      middleName: learner.middleName || '',
      lrn: learner.lrn,
      birthdate: formatDateMmDdYyyy(learner.dateOfBirth),
      sex: learner.gender,
      eligibilityCompleterKey: `${scopeKey}::sf10.${learner.id}.eligComp`,
      eligibilityCompleter: eligComp,
      eligibilityGenAvgKey: `${scopeKey}::sf10.${learner.id}.eligAvg`,
      eligibilityGenAvg: eligAvg,
      eligibilitySchoolKey: `${scopeKey}::sf10.${learner.id}.eligSch`,
      eligibilitySchool: eligSchool,
      eligibilitySchoolIdKey: `${scopeKey}::sf10.${learner.id}.eligId`,
      eligibilitySchoolId: eligId,
      eligibilitySchoolAddressKey: `${scopeKey}::sf10.${learner.id}.eligAddr`,
      eligibilitySchoolAddress: eligAddr,
      eligibilityOtherCredentialKey: `${scopeKey}::sf10.${learner.id}.eligOther`,
      eligibilityOtherCredential: eligOther,
      scholasticBoxes,
      certificationEligibleGradeKey: `${scopeKey}::sf10.${learner.id}.certGrade`,
      certificationEligibleGrade: certGrade,
      certificationDateKey: `${scopeKey}::sf10.${learner.id}.certDate`,
      certificationDate: certDate,
    },
    signatories: buildSignatories(
      input,
      scopeKey,
      flags,
      'Prepared by:',
      learner.adviserName || '',
      'School Registrar / Class Adviser',
      'Certified True and Correct:',
    ),
    legendNotes: [
      'Official DepEd SF10 Permanent Academic Record. Fields not present in database remain blank until filled during review.',
    ],
    flags,
  };
}

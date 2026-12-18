import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { calculateAgeYears, calculateBmiAndHfa } from '../lib/whoStandards';
import { useAuth } from './AuthContext';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AuditLog,
  AuthorizedAccount,
  BackupRecord,
  BookIssue,
  CalendarEvent,
  GeneratedForm,
  GradeRecord,
  HealthRecord,
  Learner,
  LearnerRequirement,
  LearningResource,
  Personnel,
  SchoolSettings,
  TeacherAssignment,
  UserProfile,
} from '../types/sdms';

export const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
  schoolName: 'WESTERN BUKIDNON ACADEMY, INC.',
  schoolId: '405128',
  schoolAddress: 'Western Bukidnon, Philippines',
  division: 'Division of Bukidnon',
  region: 'Region X - Northern Mindanao',
  schoolHeadName: 'JOSEFINA S. VALENDEZ',
  schoolHeadTitle: 'School Principal',
  currentSchoolYear: '2026-2027',
  logoDataUrl: '/assets/aistudio/unnamed_fe90b3a2.webp',
  idThemeColor: '#166534',
  idTemplateStyle: 'aroroy',
  updatedBy: 'system',
};

interface DataContextValue {
  loadingData: boolean;
  schoolSettings: SchoolSettings;
  learners: Learner[];
  personnel: Personnel[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  healthRecords: HealthRecord[];
  booksIssued: BookIssue[];
  requirements: LearnerRequirement[];
  learningResources: LearningResource[];
  calendarEvents: CalendarEvent[];
  generatedForms: GeneratedForm[];
  backups: BackupRecord[];
  authorizedAccounts: AuthorizedAccount[];
  usersList: UserProfile[];
  auditLogs: AuditLog[];
  refreshAllData: () => Promise<void>;
  logAudit: (action: string, module: string, targetId: string, details: string) => Promise<void>;
  saveSchoolSettings: (next: Omit<SchoolSettings, 'updatedAt' | 'updatedBy'>) => Promise<void>;
  upsertLearner: (learner: Omit<Learner, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string>;
  importLearnersBatch: (items: Omit<Learner, 'id' | 'createdAt' | 'updatedAt'>[]) => Promise<number>;
  deleteLearner: (id: string, name: string) => Promise<void>;
  upsertPersonnel: (person: Omit<Personnel, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string>;
  deletePersonnel: (id: string) => Promise<void>;
  saveAttendanceBatch: (
    records: { learner: Learner; date: string; status: AttendanceStatus; remarks: string }[],
  ) => Promise<void>;
  saveGradeRecord: (
    record: Omit<GradeRecord, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  saveHealthRecord: (
    learner: Learner,
    heightCm: number,
    weightKg: number,
    monitoringDate: string,
    notes: string,
  ) => Promise<void>;
  saveBookIssue: (
    issue: Omit<BookIssue, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  saveRequirement: (
    req: Omit<LearnerRequirement, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  addLearningResource: (res: Omit<LearningResource, 'id' | 'createdAt'>) => Promise<void>;
  deleteLearningResource: (id: string) => Promise<void>;
  addCalendarEvent: (ev: Omit<CalendarEvent, 'id' | 'createdAt'>) => Promise<void>;
  deleteCalendarEvent: (id: string) => Promise<void>;
  recordGeneratedForm: (form: Omit<GeneratedForm, 'id' | 'createdAt'>) => Promise<void>;
  createBackup: (label: string, backupType: 'Manual' | 'Scheduled') => Promise<BackupRecord>;
  restoreBackup: (backup: BackupRecord) => Promise<void>;
  saveAuthorizedAccount: (acct: Omit<AuthorizedAccount, 'id' | 'createdAt' | 'updatedAt'>, isEdit?: boolean) => Promise<void>;
  deleteAuthorizedAccount: (emailId: string) => Promise<void>;
  updateUserAccount: (
    uid: string,
    patch: Partial<
      Pick<
        UserProfile,
        | 'role'
        | 'active'
        | 'assignedSection'
        | 'linkedLearnerId'
        | 'employeeId'
        | 'position'
        | 'department'
        | 'assignedGrade'
        | 'contactNumber'
        | 'facePhotoDataUrl'
        | 'requireFaceVerification'
        | 'faceVerified'
        | 'pinHash'
        | 'pinVerified'
      >
    >,
  ) => Promise<void>;
  seedSampleSchoolData: () => Promise<void>;
  teacherAssignments: TeacherAssignment[];
  saveTeacherAssignment: (assignment: Omit<TeacherAssignment, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string>;
  deleteTeacherAssignment: (id: string) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { accessStatus, userProfile, needsPinVerification } = useAuth();
  const [loadingData, setLoadingData] = useState(false);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(DEFAULT_SCHOOL_SETTINGS);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [booksIssued, setBooksIssued] = useState<BookIssue[]>([]);
  const [requirements, setRequirements] = useState<LearnerRequirement[]>([]);
  const [learningResources, setLearningResources] = useState<LearningResource[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [generatedForms, setGeneratedForms] = useState<GeneratedForm[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [authorizedAccounts, setAuthorizedAccounts] = useState<AuthorizedAccount[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<TeacherAssignment[]>([]);

  const logAudit = useCallback(
    async (action: string, module: string, targetId: string, details: string) => {
      if (!userProfile) return;
      const id = makeId('log');
      const entry: Omit<AuditLog, 'id'> = {
        actorUid: userProfile.uid,
        actorEmail: userProfile.email,
        actorRole: userProfile.role,
        action: action.slice(0, 80),
        module: module.slice(0, 60),
        targetId: targetId.slice(0, 128),
        details: details.slice(0, 300),
        createdAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'auditLogs', id), entry);
        setAuditLogs((prev) => [{ id, ...entry, createdAt: new Date() }, ...prev.slice(0, 99)]);
      } catch {
        // Non-blocking for non-privileged roles if rules restrict
      }
    },
    [userProfile],
  );

  const refreshAllData = useCallback(async () => {
    if (accessStatus !== 'authorized' || !userProfile || needsPinVerification) return;
    setLoadingData(true);
    try {
      const settingsSnap = await getDoc(doc(db, 'schoolSettings', 'main'));
      if (settingsSnap.exists()) {
        const raw = settingsSnap.data() as SchoolSettings;
        if (raw.schoolName === 'Malaya High School') {
          setSchoolSettings({ id: settingsSnap.id, ...DEFAULT_SCHOOL_SETTINGS });
        } else {
          setSchoolSettings({
            id: settingsSnap.id,
            ...raw,
            logoDataUrl: raw.logoDataUrl || DEFAULT_SCHOOL_SETTINGS.logoDataUrl,
          });
        }
      } else {
        setSchoolSettings(DEFAULT_SCHOOL_SETTINGS);
      }

      const [resSnap, calSnap] = await Promise.all([
        getDocs(query(collection(db, 'learningResources'), limit(150))),
        getDocs(query(collection(db, 'calendarEvents'), limit(150))),
      ]);
      setLearningResources(resSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningResource, 'id'>) })));
      setCalendarEvents(calSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CalendarEvent, 'id'>) })));

      const isStaff = ['admin', 'school_head', 'registrar', 'teacher'].includes(userProfile.role);

      if (isStaff) {
        const [lSnap, pSnap, aSnap, gSnap, hSnap, bSnap, rSnap, fSnap, taSnap] = await Promise.all([
          getDocs(query(collection(db, 'learners'), limit(300))),
          getDocs(query(collection(db, 'personnel'), limit(150))),
          getDocs(query(collection(db, 'attendance'), limit(500))),
          getDocs(query(collection(db, 'grades'), limit(500))),
          getDocs(query(collection(db, 'healthRecords'), limit(300))),
          getDocs(query(collection(db, 'booksIssued'), limit(300))),
          getDocs(query(collection(db, 'learnerRequirements'), limit(400))),
          getDocs(query(collection(db, 'generatedForms'), limit(150))),
          getDocs(query(collection(db, 'teacherAssignments'), limit(200))),
        ]);

        const loadedTeacherAssignments = taSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherAssignment, 'id'>) }));
        setTeacherAssignments(loadedTeacherAssignments);

        let loadedLearners = lSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Learner, 'id'>) }))
          .sort((a, b) => a.fullName.localeCompare(b.fullName));

        if (userProfile.role === 'teacher') {
          const myAssignments = loadedTeacherAssignments.filter((ta) => ta.teacherEmail.toLowerCase() === userProfile.email.toLowerCase());
          const assignedIds = new Set<string>();
          myAssignments.forEach((ta) => ta.learnerIds?.forEach((id) => assignedIds.add(id)));
          if (assignedIds.size > 0) {
            loadedLearners = loadedLearners.filter((l) => assignedIds.has(l.id));
          } else if (userProfile.assignedSection) {
            loadedLearners = loadedLearners.filter((l) => l.section.toLowerCase() === userProfile.assignedSection.toLowerCase());
          }
        }

        setLearners(loadedLearners);
        setPersonnel(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Personnel, 'id'>) })));
        setAttendance(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })));
        setGrades(gSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) })));
        setHealthRecords(hSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HealthRecord, 'id'>) })));
        setBooksIssued(bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookIssue, 'id'>) })));
        setRequirements(rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearnerRequirement, 'id'>) })));
        setGeneratedForms(fSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GeneratedForm, 'id'>) })));

        if (userProfile.role === 'admin' || userProfile.role === 'school_head') {
          const logSnap = await getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100)));
          setAuditLogs(logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })));
        }

        if (userProfile.role === 'admin') {
          const [acctSnap, uSnap, bkSnap] = await Promise.all([
            getDocs(query(collection(db, 'authorizedAccounts'), limit(150))),
            getDocs(query(collection(db, 'users'), limit(150))),
            getDocs(query(collection(db, 'backups'), limit(50))),
          ]);
          setAuthorizedAccounts(acctSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuthorizedAccount, 'id'>) })));
          setUsersList(uSnap.docs.map((d) => d.data() as UserProfile));
          setBackups(bkSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BackupRecord, 'id'>) })));
        }
      } else {
        // Parent / Student scoped access to linked learner
        const linkedId = userProfile.linkedLearnerId;
        if (linkedId) {
          const lDoc = await getDoc(doc(db, 'learners', linkedId));
          setLearners(lDoc.exists() ? [{ id: lDoc.id, ...(lDoc.data() as Omit<Learner, 'id'>) }] : []);

          const [aSnap, gSnap, hSnap, bSnap, rSnap] = await Promise.all([
            getDocs(query(collection(db, 'attendance'), where('learnerId', '==', linkedId), limit(200))),
            getDocs(query(collection(db, 'grades'), where('learnerId', '==', linkedId), limit(100))),
            getDocs(query(collection(db, 'healthRecords'), where('learnerId', '==', linkedId), limit(50))),
            getDocs(query(collection(db, 'booksIssued'), where('learnerId', '==', linkedId), limit(50))),
            getDocs(query(collection(db, 'learnerRequirements'), where('learnerId', '==', linkedId), limit(50))),
          ]);
          setAttendance(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })));
          setGrades(gSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) })));
          setHealthRecords(hSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HealthRecord, 'id'>) })));
          setBooksIssued(bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookIssue, 'id'>) })));
          setRequirements(rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearnerRequirement, 'id'>) })));
        } else {
          setLearners([]);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'sdms');
    } finally {
      setLoadingData(false);
    }
  }, [accessStatus, userProfile, needsPinVerification]);

  useEffect(() => {
    if (accessStatus === 'authorized' && !needsPinVerification) {
      void refreshAllData();
    }
  }, [accessStatus, needsPinVerification, refreshAllData]);

  const saveSchoolSettings = async (next: Omit<SchoolSettings, 'updatedAt' | 'updatedBy'>) => {
    if (!userProfile) return;
    const payload = {
      schoolName: next.schoolName,
      schoolId: next.schoolId,
      schoolAddress: next.schoolAddress,
      division: next.division,
      region: next.region,
      schoolHeadName: next.schoolHeadName,
      schoolHeadTitle: next.schoolHeadTitle,
      currentSchoolYear: next.currentSchoolYear,
      logoDataUrl: next.logoDataUrl,
      idThemeColor: next.idThemeColor,
      idTemplateStyle: next.idTemplateStyle,
      updatedBy: userProfile.email,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'schoolSettings', 'main'), payload);
      setSchoolSettings({ id: 'main', ...payload });
      await logAudit('UPDATE_SETTINGS', 'School Settings', 'main', `Updated school identity: ${next.schoolName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'schoolSettings/main');
    }
  };

  const upsertLearner = async (
    learner: Omit<Learner, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ): Promise<string> => {
    const id = existingId || makeId('lrn');
    try {
      if (existingId) {
        await updateDoc(doc(db, 'learners', id), {
          ...learner,
          updatedAt: serverTimestamp(),
        });
        setLearners((prev) => prev.map((l) => (l.id === id ? { ...l, ...learner, id } : l)));
        await logAudit('UPDATE_LEARNER', 'Learner Registry', id, `Updated ${learner.fullName} (${learner.lrn})`);
      } else {
        await setDoc(doc(db, 'learners', id), {
          ...learner,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setLearners((prev) => [{ id, ...learner }, ...prev].sort((a, b) => a.fullName.localeCompare(b.fullName)));
        await logAudit('CREATE_LEARNER', 'Learner Registry', id, `Enrolled ${learner.fullName} (${learner.lrn})`);
      }
      return id;
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `learners/${id}`);
    }
  };

  const importLearnersBatch = async (items: Omit<Learner, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<number> => {
    const batch = writeBatch(db);
    const created: Learner[] = [];
    items.forEach((item, index) => {
      const id = `lrn_${Date.now()}_${index}`;
      batch.set(doc(db, 'learners', id), {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push({ id, ...item });
    });
    try {
      await batch.commit();
      setLearners((prev) => [...created, ...prev].sort((a, b) => a.fullName.localeCompare(b.fullName)));
      await logAudit('IMPORT_LEARNERS', 'Learner Registry', 'batch', `Imported ${created.length} learners via CSV/Excel`);
      return created.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'learners');
    }
  };

  const deleteLearner = async (id: string, name: string) => {
    try {
      await deleteDoc(doc(db, 'learners', id));
      setLearners((prev) => prev.filter((l) => l.id !== id));
      await logAudit('DELETE_LEARNER', 'Learner Registry', id, `Deleted record for ${name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `learners/${id}`);
    }
  };

  const upsertPersonnel = async (
    person: Omit<Personnel, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ): Promise<string> => {
    const id = existingId || makeId('per');
    const cleanPerson = Object.fromEntries(
      Object.entries(person).filter(([, value]) => value !== undefined),
    ) as Omit<Personnel, 'id' | 'createdAt' | 'updatedAt'>;
    try {
      if (existingId) {
        await updateDoc(doc(db, 'personnel', id), { ...cleanPerson, updatedAt: serverTimestamp() });
        setPersonnel((prev) => prev.map((p) => (p.id === id ? { ...p, ...cleanPerson, id } : p)));
      } else {
        await setDoc(doc(db, 'personnel', id), {
          ...cleanPerson,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setPersonnel((prev) => [{ id, ...cleanPerson }, ...prev]);
      }
      await logAudit(existingId ? 'UPDATE_PERSONNEL' : 'CREATE_PERSONNEL', 'Personnel', id, cleanPerson.fullName);
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `personnel/${id}`);
    }
  };

  const deletePersonnel = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'personnel', id));
      setPersonnel((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `personnel/${id}`);
    }
  };

  const saveTeacherAssignment = async (
    assignment: Omit<TeacherAssignment, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ): Promise<string> => {
    const id = existingId || makeId('tas');
    try {
      if (existingId) {
        await updateDoc(doc(db, 'teacherAssignments', id), {
          ...assignment,
          updatedAt: serverTimestamp(),
        });
        setTeacherAssignments((prev) =>
          prev.map((ta) => (ta.id === id ? { ...ta, ...assignment, id } : ta)),
        );
      } else {
        await setDoc(doc(db, 'teacherAssignments', id), {
          ...assignment,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setTeacherAssignments((prev) => [{ id, ...assignment }, ...prev]);
      }
      await logAudit(
        existingId ? 'UPDATE_TEACHER_ASSIGNMENT' : 'CREATE_TEACHER_ASSIGNMENT',
        'Teacher Assignment',
        id,
        `Teacher: ${assignment.teacherName} (${assignment.gradeLevel} - ${assignment.section})`,
      );
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `teacherAssignments/${id}`);
      throw err;
    }
  };

  const deleteTeacherAssignment = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'teacherAssignments', id));
      setTeacherAssignments((prev) => prev.filter((ta) => ta.id !== id));
      await logAudit('DELETE_TEACHER_ASSIGNMENT', 'Teacher Assignment', id, `Deleted assignment ${id}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `teacherAssignments/${id}`);
    }
  };

  const saveAttendanceBatch = async (
    records: { learner: Learner; date: string; status: AttendanceStatus; remarks: string }[],
  ) => {
    if (!userProfile) return;
    const batch = writeBatch(db);
    const updatedItems: AttendanceRecord[] = [];
    for (const item of records) {
      const id = `${item.date}_${item.learner.id}`;
      const existing = attendance.find((a) => a.id === id);
      const month = item.date.slice(0, 7);
      const payload = {
        learnerId: item.learner.id,
        lrn: item.learner.lrn,
        learnerName: item.learner.fullName,
        gradeLevel: item.learner.gradeLevel,
        section: item.learner.section,
        schoolYear: item.learner.schoolYear,
        date: item.date,
        month,
        status: item.status,
        remarks: item.remarks,
        recordedBy: userProfile.email,
      };
      if (existing) {
        batch.update(doc(db, 'attendance', id), {
          status: item.status,
          remarks: item.remarks,
          recordedBy: userProfile.email,
          gradeLevel: item.learner.gradeLevel,
          section: item.learner.section,
          learnerName: item.learner.fullName,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'attendance', id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      updatedItems.push({ id, ...payload });
    }
    try {
      await batch.commit();
      setAttendance((prev) => {
        const map = new Map(prev.map((a) => [a.id, a]));
        updatedItems.forEach((u) => map.set(u.id, u));
        return Array.from(map.values());
      });
      await logAudit('SAVE_ATTENDANCE', 'Attendance Center', records[0]?.date ?? 'batch', `Saved ${records.length} attendance entries`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'attendance');
    }
  };

  const saveGradeRecord = async (
    record: Omit<GradeRecord, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    const safeSubj = record.subject.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 24);
    const id = existingId || `${record.schoolYear}_${record.learnerId}_${safeSubj}`;
    const existing = grades.find((g) => g.id === id);
    try {
      if (existing) {
        await updateDoc(doc(db, 'grades', id), {
          q1: record.q1,
          q2: record.q2,
          q3: record.q3,
          q4: record.q4,
          finalRating: record.finalRating,
          remarks: record.remarks,
          encodedBy: record.encodedBy,
          gradeLevel: record.gradeLevel,
          section: record.section,
          learnerName: record.learnerName,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'grades', id), {
          ...record,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setGrades((prev) => {
        const filtered = prev.filter((g) => g.id !== id);
        return [{ id, ...record }, ...filtered];
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `grades/${id}`);
    }
  };

  const saveHealthRecord = async (
    learner: Learner,
    heightCm: number,
    weightKg: number,
    monitoringDate: string,
    notes: string,
  ) => {
    if (!userProfile) return;
    const ageYears = calculateAgeYears(learner.dateOfBirth, monitoringDate);
    const { bmi, bmiStatus, hfaStatus } = calculateBmiAndHfa(heightCm, weightKg, ageYears, learner.gender);
    const id = makeId('hlth');
    const payload: Omit<HealthRecord, 'id' | 'createdAt' | 'updatedAt'> = {
      learnerId: learner.id,
      lrn: learner.lrn,
      learnerName: learner.fullName,
      gender: learner.gender,
      ageYears,
      gradeLevel: learner.gradeLevel,
      section: learner.section,
      schoolYear: learner.schoolYear,
      heightCm,
      weightKg,
      bmi,
      bmiStatus,
      hfaStatus,
      monitoringDate,
      notes,
      recordedBy: userProfile.email,
    };
    try {
      await setDoc(doc(db, 'healthRecords', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setHealthRecords((prev) => [{ id, ...payload }, ...prev]);
      await logAudit('RECORD_BMI_HFA', 'Health & Nutrition', id, `${learner.fullName}: BMI ${bmi} (${bmiStatus})`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `healthRecords/${id}`);
    }
  };

  const saveBookIssue = async (
    issue: Omit<BookIssue, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    const id = existingId || makeId('bk');
    try {
      if (existingId) {
        await updateDoc(doc(db, 'booksIssued', id), {
          dateReturned: issue.dateReturned,
          condition: issue.condition,
          status: issue.status,
          updatedAt: serverTimestamp(),
        });
        setBooksIssued((prev) => prev.map((b) => (b.id === id ? { ...b, ...issue, id } : b)));
      } else {
        await setDoc(doc(db, 'booksIssued', id), {
          ...issue,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setBooksIssued((prev) => [{ id, ...issue }, ...prev]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `booksIssued/${id}`);
    }
  };

  const saveRequirement = async (
    req: Omit<LearnerRequirement, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    const id = existingId || makeId('req');
    try {
      if (existingId) {
        await updateDoc(doc(db, 'learnerRequirements', id), {
          status: req.status,
          teacherRemark: req.teacherRemark,
          note: req.note,
          updatedBy: req.updatedBy,
          updatedAt: serverTimestamp(),
        });
        setRequirements((prev) => prev.map((r) => (r.id === id ? { ...r, ...req, id } : r)));
      } else {
        await setDoc(doc(db, 'learnerRequirements', id), {
          ...req,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setRequirements((prev) => [{ id, ...req }, ...prev]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `learnerRequirements/${id}`);
    }
  };

  const addLearningResource = async (res: Omit<LearningResource, 'id' | 'createdAt'>) => {
    const id = makeId('res');
    try {
      await setDoc(doc(db, 'learningResources', id), {
        ...res,
        createdAt: serverTimestamp(),
      });
      setLearningResources((prev) => [{ id, ...res }, ...prev]);
      await logAudit('UPLOAD_RESOURCE', 'Learning Resources', id, `Uploaded ${res.title} (${res.fileType})`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `learningResources/${id}`);
    }
  };

  const deleteLearningResource = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'learningResources', id));
      setLearningResources((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `learningResources/${id}`);
    }
  };

  const addCalendarEvent = async (ev: Omit<CalendarEvent, 'id' | 'createdAt'>) => {
    const id = makeId('evt');
    try {
      await setDoc(doc(db, 'calendarEvents', id), {
        ...ev,
        createdAt: serverTimestamp(),
      });
      setCalendarEvents((prev) => [{ id, ...ev }, ...prev]);
      await logAudit('ADD_CALENDAR_EVENT', 'School Calendar', id, `${ev.category}: ${ev.title}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `calendarEvents/${id}`);
    }
  };

  const deleteCalendarEvent = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'calendarEvents', id));
      setCalendarEvents((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `calendarEvents/${id}`);
    }
  };

  const recordGeneratedForm = async (form: Omit<GeneratedForm, 'id' | 'createdAt'>) => {
    const id = makeId('frm');
    try {
      await setDoc(doc(db, 'generatedForms', id), {
        ...form,
        createdAt: serverTimestamp(),
      });
      setGeneratedForms((prev) => [{ id, ...form, createdAt: new Date() }, ...prev]);
      await logAudit('GENERATE_FORM', 'School Forms', id, `Generated ${form.formType}: ${form.title}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `generatedForms/${id}`);
    }
  };

  const createBackup = async (label: string, backupType: 'Manual' | 'Scheduled'): Promise<BackupRecord> => {
    if (!userProfile) throw new Error('Unauthorized');
    const id = makeId('bkp');
    const sanitizeForMap = <T extends Record<string, unknown>>(items: T[]) =>
      items.map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest);

    const snapshot = {
      schoolSettings: { ...schoolSettings, updatedAt: null },
      learners: sanitizeForMap(learners as unknown as Record<string, unknown>[]),
      personnel: sanitizeForMap(personnel as unknown as Record<string, unknown>[]),
      attendance: sanitizeForMap(attendance as unknown as Record<string, unknown>[]),
      grades: sanitizeForMap(grades as unknown as Record<string, unknown>[]),
      healthRecords: sanitizeForMap(healthRecords as unknown as Record<string, unknown>[]),
      booksIssued: sanitizeForMap(booksIssued as unknown as Record<string, unknown>[]),
      requirements: sanitizeForMap(requirements as unknown as Record<string, unknown>[]),
      calendarEvents: sanitizeForMap(calendarEvents as unknown as Record<string, unknown>[]),
    };
    const recordCount =
      learners.length +
      personnel.length +
      attendance.length +
      grades.length +
      healthRecords.length +
      booksIssued.length +
      requirements.length +
      calendarEvents.length;

    const payload: Omit<BackupRecord, 'id' | 'createdAt'> = {
      label,
      backupType,
      recordCount,
      createdBy: userProfile.email,
      snapshot,
    };

    try {
      await setDoc(doc(db, 'backups', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      const created: BackupRecord = { id, ...payload, createdAt: new Date() };
      setBackups((prev) => [created, ...prev]);
      await logAudit('CREATE_BACKUP', 'Backup & Restore', id, `${backupType} backup "${label}" (${recordCount} records)`);
      return created;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `backups/${id}`);
    }
  };

  useEffect(() => {
    if (accessStatus !== 'authorized' || userProfile?.role !== 'admin' || loadingData || learners.length === 0) {
      return;
    }
    const schedule = localStorage.getItem('sdms_auto_backup_schedule');
    if (schedule !== 'daily' && schedule !== 'weekly') return;
    const intervalMs = schedule === 'daily' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const lastRun = Number(localStorage.getItem('sdms_last_auto_backup_ts') || '0');
    if (Date.now() - lastRun < intervalMs) return;

    localStorage.setItem('sdms_last_auto_backup_ts', String(Date.now()));
    const todayLabel = `Scheduled ${schedule === 'daily' ? 'Daily' : 'Weekly'} Backup (${new Date().toISOString().slice(0, 10)})`;
    void createBackup(todayLabel, 'Scheduled').catch(() => {
      // Non-blocking background scheduled snapshot
    });
  }, [accessStatus, userProfile?.role, loadingData, learners.length]);

  const restoreBackup = async (backup: BackupRecord) => {
    const snap = backup.snapshot as {
      learners?: Learner[];
      personnel?: Personnel[];
      attendance?: AttendanceRecord[];
      grades?: GradeRecord[];
      healthRecords?: HealthRecord[];
      booksIssued?: BookIssue[];
      requirements?: LearnerRequirement[];
      calendarEvents?: CalendarEvent[];
    };

    try {
      // Phase 1: Restore learners & personnel & calendar first
      const batch1 = writeBatch(db);
      for (const l of snap.learners ?? []) {
        const { id, ...rest } = l;
        batch1.set(doc(db, 'learners', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      for (const p of snap.personnel ?? []) {
        const { id, ...rest } = p;
        batch1.set(doc(db, 'personnel', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      for (const c of snap.calendarEvents ?? []) {
        const { id, ...rest } = c;
        batch1.set(doc(db, 'calendarEvents', id), { ...rest, createdAt: serverTimestamp() });
      }
      await batch1.commit();

      // Phase 2: Restore learner-dependent records
      const batch2 = writeBatch(db);
      for (const a of snap.attendance ?? []) {
        const { id, ...rest } = a;
        batch2.set(doc(db, 'attendance', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      for (const g of snap.grades ?? []) {
        const { id, ...rest } = g;
        batch2.set(doc(db, 'grades', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      for (const h of snap.healthRecords ?? []) {
        const { id, ...rest } = h;
        batch2.set(doc(db, 'healthRecords', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      for (const b of snap.booksIssued ?? []) {
        const { id, ...rest } = b;
        batch2.set(doc(db, 'booksIssued', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      for (const r of snap.requirements ?? []) {
        const { id, ...rest } = r;
        batch2.set(doc(db, 'learnerRequirements', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      await batch2.commit();

      await logAudit('RESTORE_BACKUP', 'Backup & Restore', backup.id, `Restored backup "${backup.label}"`);
      await refreshAllData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'backups/restore');
    }
  };

  const saveAuthorizedAccount = async (
    acct: Omit<AuthorizedAccount, 'id' | 'createdAt' | 'updatedAt'>,
    isEdit = false,
  ) => {
    const emailId = acct.email.trim().toLowerCase();
    const existingAcct = authorizedAccounts.find((a) => a.id === emailId);
    const oldPinHash = existingAcct?.pinHash ?? '';
    const newPinHash = acct.pinHash ?? '';

    const normalizedPayload = {
      displayName: acct.displayName,
      role: acct.role,
      assignedSection: acct.assignedSection ?? '',
      linkedLearnerId: acct.linkedLearnerId ?? '',
      employeeId: acct.employeeId ?? '',
      position: acct.position ?? '',
      department: acct.department ?? '',
      assignedGrade: acct.assignedGrade ?? '',
      contactNumber: acct.contactNumber ?? '',
      facePhotoDataUrl: acct.facePhotoDataUrl ?? '',
      requireFaceVerification: acct.requireFaceVerification ?? false,
      pinHash: newPinHash,
      active: acct.active,
    };

    try {
      // Enforce unique PIN across accounts & sync pinPasses/{pinHash}
      if (newPinHash && newPinHash.length === 64) {
        const passRef = doc(db, 'pinPasses', newPinHash);
        const existingPassSnap = await getDoc(passRef);
        if (existingPassSnap.exists()) {
          const existingPassEmail = String(existingPassSnap.data()?.email ?? '').toLowerCase();
          if (existingPassEmail && existingPassEmail !== emailId) {
            throw new Error('This Portal PIN is already assigned to another account. Please use a unique PIN.');
          }
          await updateDoc(passRef, {
            displayName: acct.displayName,
            role: acct.role,
            assignedSection: acct.assignedSection ?? '',
            linkedLearnerId: acct.linkedLearnerId ?? '',
            employeeId: acct.employeeId ?? '',
            position: acct.position ?? '',
            department: acct.department ?? '',
            assignedGrade: acct.assignedGrade ?? '',
            contactNumber: acct.contactNumber ?? '',
            active: acct.active,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(passRef, {
            pinHash: newPinHash,
            email: emailId,
            displayName: acct.displayName,
            role: acct.role,
            assignedSection: acct.assignedSection ?? '',
            linkedLearnerId: acct.linkedLearnerId ?? '',
            employeeId: acct.employeeId ?? '',
            position: acct.position ?? '',
            department: acct.department ?? '',
            assignedGrade: acct.assignedGrade ?? '',
            contactNumber: acct.contactNumber ?? '',
            active: acct.active,
            createdBy: acct.createdBy || userProfile?.email || 'admin',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (oldPinHash && oldPinHash.length === 64 && oldPinHash !== newPinHash) {
        await deleteDoc(doc(db, 'pinPasses', oldPinHash)).catch(() => {});
      }

      const targetDocRef = doc(db, 'authorizedAccounts', emailId);
      const targetDocSnap = await getDoc(targetDocRef);
      const docAlreadyExists = targetDocSnap.exists() || Boolean(existingAcct);

      if (docAlreadyExists || isEdit) {
        await updateDoc(targetDocRef, {
          ...normalizedPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(targetDocRef, {
          ...normalizedPayload,
          email: emailId,
          createdBy: acct.createdBy || userProfile?.email || 'insidebukidnon08@gmail.com',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await logAudit(isEdit ? 'UPDATE_ACCOUNT' : 'CREATE_ACCOUNT', 'User Management', emailId, `Role: ${acct.role}`);
      await refreshAllData();
    } catch (err) {
      if (err instanceof Error && err.message.includes('already assigned to another account')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.WRITE, `authorizedAccounts/${emailId}`);
    }
  };

  const deleteAuthorizedAccount = async (emailId: string) => {
    try {
      const targetAcct = authorizedAccounts.find((a) => a.id === emailId);
      if (targetAcct?.pinHash && targetAcct.pinHash.length === 64) {
        await deleteDoc(doc(db, 'pinPasses', targetAcct.pinHash)).catch(() => {});
      }
      await deleteDoc(doc(db, 'authorizedAccounts', emailId));
      setAuthorizedAccounts((prev) => prev.filter((a) => a.id !== emailId));
      await logAudit('DELETE_ACCOUNT', 'User Management', emailId, `Revoked invitation for ${emailId}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `authorizedAccounts/${emailId}`);
    }
  };

  const updateUserAccount = async (
    uid: string,
    patch: Partial<
      Pick<
        UserProfile,
        | 'role'
        | 'active'
        | 'assignedSection'
        | 'linkedLearnerId'
        | 'employeeId'
        | 'position'
        | 'department'
        | 'assignedGrade'
        | 'contactNumber'
        | 'facePhotoDataUrl'
        | 'requireFaceVerification'
        | 'faceVerified'
        | 'pinHash'
        | 'pinVerified'
      >
    >,
  ) => {
    const existingUser = usersList.find((u) => u.uid === uid);
    try {
      if (patch.pinHash && patch.pinHash.length === 64 && existingUser) {
        const passRef = doc(db, 'pinPasses', patch.pinHash);
        const existingPassSnap = await getDoc(passRef);
        const emailLower = existingUser.email.trim().toLowerCase();
        if (existingPassSnap.exists()) {
          const existingPassEmail = String(existingPassSnap.data()?.email ?? '').toLowerCase();
          if (existingPassEmail && existingPassEmail !== emailLower) {
            throw new Error('This Portal PIN is already assigned to another account. Please use a unique PIN.');
          }
          await updateDoc(passRef, {
            role: patch.role ?? existingUser.role,
            assignedSection: patch.assignedSection ?? existingUser.assignedSection ?? '',
            linkedLearnerId: patch.linkedLearnerId ?? existingUser.linkedLearnerId ?? '',
            active: patch.active ?? existingUser.active,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(passRef, {
            pinHash: patch.pinHash,
            email: emailLower,
            displayName: existingUser.displayName,
            role: patch.role ?? existingUser.role,
            assignedSection: patch.assignedSection ?? existingUser.assignedSection ?? '',
            linkedLearnerId: patch.linkedLearnerId ?? existingUser.linkedLearnerId ?? '',
            employeeId: existingUser.employeeId ?? '',
            position: existingUser.position ?? '',
            department: existingUser.department ?? '',
            assignedGrade: existingUser.assignedGrade ?? '',
            contactNumber: existingUser.contactNumber ?? '',
            active: patch.active ?? existingUser.active,
            createdBy: userProfile?.email ?? 'admin',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (existingUser.pinHash && existingUser.pinHash.length === 64 && existingUser.pinHash !== patch.pinHash) {
          await deleteDoc(doc(db, 'pinPasses', existingUser.pinHash)).catch(() => {});
        }
      } else if (existingUser?.pinHash && existingUser.pinHash.length === 64) {
        const passRef = doc(db, 'pinPasses', existingUser.pinHash);
        const passSnap = await getDoc(passRef).catch(() => null);
        if (passSnap?.exists()) {
          await updateDoc(passRef, {
            role: patch.role ?? existingUser.role,
            assignedSection: patch.assignedSection ?? existingUser.assignedSection ?? '',
            linkedLearnerId: patch.linkedLearnerId ?? existingUser.linkedLearnerId ?? '',
            active: patch.active ?? existingUser.active,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await updateDoc(doc(db, 'users', uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      setUsersList((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...patch } : u)));
      await logAudit('UPDATE_USER_ACCOUNT', 'User Management', uid, `Updated fields: ${Object.keys(patch).join(', ')}`);
    } catch (err) {
      if (err instanceof Error && err.message.includes('already assigned to another account')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const seedSampleSchoolData = async () => {
    if (!userProfile) return;
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);

    const sampleLearners: Omit<Learner, 'createdAt' | 'updatedAt'>[] = [
      {
        id: 'lrn_demo_1',
        lrn: '123456789123',
        lastName: 'Dela Cruz',
        firstName: 'Juan',
        middleName: 'Del',
        extensionName: '',
        fullName: 'Dela Cruz, Juan Del',
        photoDataUrl: '',
        dateOfBirth: '2009-12-08',
        age: 16,
        gender: 'Male',
        gradeLevel: 'Grade 11',
        section: 'STEM-A',
        schoolYear: '2026-2027',
        trackStrand: 'Academic - STEM',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Galas, Ruby G.',
        address: 'Purok 2, Western Bukidnon',
        parentGuardianName: 'Maria Dela Cruz',
        parentGuardianRelation: 'Mother',
        emergencyContact: '0917-555-0142',
        enrollmentStatus: 'Enrolled',
      },
      {
        id: 'lrn_demo_2',
        lrn: '324157507092',
        lastName: 'Dela Juan',
        firstName: 'Terso',
        middleName: 'Y.',
        extensionName: '',
        fullName: 'Dela Juan, Terso Y.',
        photoDataUrl: '',
        dateOfBirth: '2010-03-14',
        age: 16,
        gender: 'Male',
        gradeLevel: 'Grade 11',
        section: 'STEM-A',
        schoolYear: '2026-2027',
        trackStrand: 'Academic - STEM',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Galas, Ruby G.',
        address: 'Purok 5, Poblacion, Bukidnon',
        parentGuardianName: 'Roberto Dela Juan',
        parentGuardianRelation: 'Father',
        emergencyContact: '0918-555-0188',
        enrollmentStatus: 'Enrolled',
      },
      {
        id: 'lrn_demo_3',
        lrn: '098765432189',
        lastName: 'Matatag',
        firstName: 'Yuly',
        middleName: 'L.',
        extensionName: '',
        fullName: 'Matatag, Yuly L.',
        photoDataUrl: '',
        dateOfBirth: '2010-06-21',
        age: 16,
        gender: 'Female',
        gradeLevel: 'Grade 11',
        section: 'HUMSS-B',
        schoolYear: '2026-2027',
        trackStrand: 'Academic - HUMSS',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Santos, Elena M.',
        address: 'Brgy. San Jose, Bukidnon',
        parentGuardianName: 'Lorna Matatag',
        parentGuardianRelation: 'Mother',
        emergencyContact: '0919-555-0211',
        enrollmentStatus: 'Enrolled',
      },
      {
        id: 'lrn_demo_4',
        lrn: '543201844241',
        lastName: 'Ylor',
        firstName: 'Gel',
        middleName: 'M.',
        extensionName: '',
        fullName: 'Ylor, Gel M.',
        photoDataUrl: '',
        dateOfBirth: '2020-09-04',
        age: 6,
        gender: 'Female',
        gradeLevel: 'Kindergarten',
        section: 'Sampaguita',
        schoolYear: '2026-2027',
        trackStrand: '',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Santos, Elena M.',
        address: 'Brgy. Mabuhay, Bukidnon',
        parentGuardianName: 'Marco Ylor',
        parentGuardianRelation: 'Father',
        emergencyContact: '0920-555-0394',
        enrollmentStatus: 'Enrolled',
      },
      {
        id: 'lrn_demo_5',
        lrn: '113374110116',
        lastName: 'Cabarles',
        firstName: 'Noah',
        middleName: 'R.',
        extensionName: '',
        fullName: 'Cabarles, Noah R.',
        photoDataUrl: '',
        dateOfBirth: '2012-05-19',
        age: 14,
        gender: 'Male',
        gradeLevel: 'Grade 9',
        section: 'Rizal',
        schoolYear: '2026-2027',
        trackStrand: '',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Reyes, Danilo P.',
        address: 'Western Bukidnon',
        parentGuardianName: 'Teresa Cabarles',
        parentGuardianRelation: 'Mother',
        emergencyContact: '0917-555-0477',
        enrollmentStatus: 'Enrolled',
      },
      {
        id: 'lrn_demo_6',
        lrn: '109844210045',
        lastName: 'Bautista',
        firstName: 'Clarisse',
        middleName: 'V.',
        extensionName: '',
        fullName: 'Bautista, Clarisse V.',
        photoDataUrl: '',
        dateOfBirth: '2015-08-12',
        age: 11,
        gender: 'Female',
        gradeLevel: 'Grade 6',
        section: 'Mabini',
        schoolYear: '2026-2027',
        trackStrand: '',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Mendoza, Carla T.',
        address: 'Purok 1, Western Bukidnon',
        parentGuardianName: 'Victor Bautista',
        parentGuardianRelation: 'Father',
        emergencyContact: '0915-555-0620',
        enrollmentStatus: 'Enrolled',
      },
      {
        id: 'lrn_demo_7',
        lrn: '108812340092',
        lastName: 'Villanueva',
        firstName: 'Miguel',
        middleName: 'S.',
        extensionName: '',
        fullName: 'Villanueva, Miguel S.',
        photoDataUrl: '',
        dateOfBirth: '2018-01-25',
        age: 8,
        gender: 'Male',
        gradeLevel: 'Grade 3',
        section: 'Bonifacio',
        schoolYear: '2026-2027',
        trackStrand: '',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Cruz, Marites L.',
        address: 'Purok 4, Western Bukidnon',
        parentGuardianName: 'Sonia Villanueva',
        parentGuardianRelation: 'Mother',
        emergencyContact: '0916-555-0891',
        enrollmentStatus: 'Enrolled',
      },
      {
        id: 'lrn_demo_8',
        lrn: '112299440018',
        lastName: 'Navarro',
        firstName: 'Angela',
        middleName: 'D.',
        extensionName: '',
        fullName: 'Navarro, Angela D.',
        photoDataUrl: '',
        dateOfBirth: '2008-11-02',
        age: 18,
        gender: 'Female',
        gradeLevel: 'Grade 12',
        section: 'ABM-A',
        schoolYear: '2026-2027',
        trackStrand: 'Academic - ABM',
        curriculum: 'Enhanced Basic Education Program (EBEP)',
        adviserName: 'Torres, Allan B.',
        address: 'Purok 3, Poblacion, Bukidnon',
        parentGuardianName: 'Dante Navarro',
        parentGuardianRelation: 'Father',
        emergencyContact: '0927-555-0933',
        enrollmentStatus: 'Enrolled',
      },
    ];

    const batch1 = writeBatch(db);
    batch1.set(doc(db, 'schoolSettings', 'main'), {
      ...DEFAULT_SCHOOL_SETTINGS,
      updatedBy: userProfile.email,
      updatedAt: serverTimestamp(),
    });

    for (const l of sampleLearners) {
      const { id, ...rest } = l;
      batch1.set(doc(db, 'learners', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const demoPersonnel = [
      { id: 'per_demo_1', employeeId: 'EMP-1001', fullName: 'Galas, Ruby G.', category: 'Teaching', position: 'Teacher III', department: 'Senior High - STEM', assignedGrade: 'Grade 11', assignedSection: 'STEM-A', email: 'r.galas@wba.edu.ph', contactNumber: '0917-100-2001', status: 'Active' },
      { id: 'per_demo_2', employeeId: 'EMP-1002', fullName: 'Santos, Elena M.', category: 'Teaching', position: 'Master Teacher I', department: 'Senior High - HUMSS', assignedGrade: 'Grade 11', assignedSection: 'HUMSS-B', email: 'e.santos@wba.edu.ph', contactNumber: '0917-100-2002', status: 'Active' },
      { id: 'per_demo_3', employeeId: 'EMP-1003', fullName: 'Reyes, Danilo P.', category: 'Teaching', position: 'Teacher II', department: 'Mathematics', assignedGrade: 'Grade 9', assignedSection: 'Rizal', email: 'd.reyes@wba.edu.ph', contactNumber: '0917-100-2003', status: 'Active' },
      { id: 'per_demo_4', employeeId: 'EMP-1004', fullName: 'Mendoza, Carla T.', category: 'Teaching', position: 'Teacher I', department: 'Elementary', assignedGrade: 'Grade 6', assignedSection: 'Mabini', email: 'c.mendoza@wba.edu.ph', contactNumber: '0917-100-2004', status: 'Active' },
      { id: 'per_demo_5', employeeId: 'EMP-2001', fullName: 'Alvarez, Marco J.', category: 'Non-Teaching', position: 'Administrative Officer II', department: 'Registrar Office', assignedGrade: '', assignedSection: '', email: 'm.alvarez@wba.edu.ph', contactNumber: '0917-200-3001', status: 'Active' },
      { id: 'per_demo_6', employeeId: 'EMP-2002', fullName: 'Flores, Nurse Joy C.', category: 'Non-Teaching', position: 'School Nurse II', department: 'Health Clinic', assignedGrade: '', assignedSection: '', email: 'j.flores@wba.edu.ph', contactNumber: '0917-200-3002', status: 'Active' },
    ];
    for (const p of demoPersonnel) {
      const { id, ...rest } = p;
      batch1.set(doc(db, 'personnel', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }

    const demoEvents = [
      { id: 'evt_demo_1', title: 'Second Quarter Periodic Examination', category: 'Examination', startDate: '2026-12-21', endDate: '2026-12-22', description: 'Quarterly assessment across Grades 7-12.', location: 'All Classrooms', createdBy: userProfile.email },
      { id: 'evt_demo_2', title: 'Year-End Faculty & PTA Recognition Assembly', category: 'School Event', startDate: '2026-12-28', endDate: '2026-12-28', description: 'Honoring top learners and reviewing SMEA metrics.', location: 'School Gymnasium', createdBy: userProfile.email },
      { id: 'evt_demo_3', title: 'SF9 Card Distribution & Parent Conference', category: 'Announcement', startDate: '2027-01-08', endDate: '2027-01-08', description: 'Parents may claim printed SF9 progress cards from class advisers.', location: 'Adviser Homerooms', createdBy: userProfile.email },
    ];
    for (const e of demoEvents) {
      const { id, ...rest } = e;
      batch1.set(doc(db, 'calendarEvents', id), { ...rest, createdAt: serverTimestamp() });
    }

    await batch1.commit();

    // Phase 2: Dependent records (attendance, grades, health, requirements, books)
    const batch2 = writeBatch(db);
    const statuses: AttendanceStatus[] = ['Present', 'Present', 'Present', 'Present', 'Late', 'Present', 'Absent', 'Present'];
    sampleLearners.forEach((l, idx) => {
      const st = statuses[idx % statuses.length];
      batch2.set(doc(db, 'attendance', `${today}_${l.id}`), {
        learnerId: l.id,
        lrn: l.lrn,
        learnerName: l.fullName,
        gradeLevel: l.gradeLevel,
        section: l.section,
        schoolYear: l.schoolYear,
        date: today,
        month,
        status: st,
        remarks: st === 'Absent' ? 'Excused medical checkup' : st === 'Late' ? 'Arrived 10 mins after bell' : '',
        recordedBy: userProfile.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const subjs = ['Filipino', 'English', 'Mathematics', 'Science'];
      subjs.forEach((subj, sIdx) => {
        const q1 = 84 + ((idx + sIdx) % 10);
        const q2 = 86 + ((idx * 2 + sIdx) % 9);
        const q3 = 87 + ((idx + sIdx * 2) % 8);
        const q4 = 88 + ((idx + sIdx) % 9);
        const finalRating = Math.round(((q1 + q2 + q3 + q4) / 4) * 10) / 10;
        batch2.set(doc(db, 'grades', `2026-2027_${l.id}_${subj}`), {
          learnerId: l.id,
          lrn: l.lrn,
          learnerName: l.fullName,
          gradeLevel: l.gradeLevel,
          section: l.section,
          schoolYear: l.schoolYear,
          subject: subj,
          q1,
          q2,
          q3,
          q4,
          finalRating,
          remarks: finalRating >= 75 ? 'Passed' : 'Failed',
          encodedBy: userProfile.email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const heightCm = 154 + idx * 3;
      const weightKg = 45 + idx * 3.2;
      const { bmi, bmiStatus, hfaStatus } = calculateBmiAndHfa(heightCm, weightKg, l.age, l.gender);
      batch2.set(doc(db, 'healthRecords', `hlth_demo_${idx + 1}`), {
        learnerId: l.id,
        lrn: l.lrn,
        learnerName: l.fullName,
        gender: l.gender,
        ageYears: l.age,
        gradeLevel: l.gradeLevel,
        section: l.section,
        schoolYear: l.schoolYear,
        heightCm,
        weightKg,
        bmi,
        bmiStatus,
        hfaStatus,
        monitoringDate: today,
        notes: 'Baseline annual SF8 nutritional assessment',
        recordedBy: userProfile.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch2.set(doc(db, 'learnerRequirements', `req_demo_${idx + 1}`), {
        learnerId: l.id,
        lrn: l.lrn,
        learnerName: l.fullName,
        gradeLevel: l.gradeLevel,
        section: l.section,
        schoolYear: l.schoolYear,
        documentName: idx % 3 === 0 ? 'SF10 (Permanent Record)' : 'PSA Birth Certificate',
        status: idx % 3 === 0 ? 'Pending' : 'Submitted',
        teacherRemark: idx % 3 === 0 ? 'Follow up with previous school registrar' : 'Verified original copy',
        note: 'Checked during enrollment intake',
        updatedBy: userProfile.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch2.set(doc(db, 'booksIssued', 'bk_demo_1'), {
      learnerId: 'lrn_demo_1',
      learnerName: 'Dela Cruz, Juan Del',
      gradeLevel: 'Grade 11',
      section: 'STEM-A',
      schoolYear: '2026-2027',
      bookTitle: 'General Mathematics Learner Material',
      subject: 'Mathematics',
      dateIssued: '2026-08-15',
      dateReturned: '',
      condition: 'Good',
      status: 'Issued',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch2.commit();
    await logAudit('SEED_DEMO_DATA', 'Dashboard', 'batch', 'Loaded fictional demonstration school dataset');
    await refreshAllData();
  };

  return (
    <DataContext.Provider
      value={{
        loadingData,
        schoolSettings,
        learners,
        personnel,
        attendance,
        grades,
        healthRecords,
        booksIssued,
        requirements,
        learningResources,
        calendarEvents,
        generatedForms,
        backups,
        authorizedAccounts,
        usersList,
        auditLogs,
        refreshAllData,
        logAudit,
        saveSchoolSettings,
        upsertLearner,
        importLearnersBatch,
        deleteLearner,
        upsertPersonnel,
        deletePersonnel,
        saveAttendanceBatch,
        saveGradeRecord,
        saveHealthRecord,
        saveBookIssue,
        saveRequirement,
        addLearningResource,
        deleteLearningResource,
        addCalendarEvent,
        deleteCalendarEvent,
        recordGeneratedForm,
        createBackup,
        restoreBackup,
        saveAuthorizedAccount,
        deleteAuthorizedAccount,
        updateUserAccount,
        seedSampleSchoolData,
        teacherAssignments,
        saveTeacherAssignment,
        deleteTeacherAssignment,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}

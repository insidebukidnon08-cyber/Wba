import type { BmiCategory, HfaCategory } from '../types/sdms';

/**
 * Official WHO Growth Reference (5-19 years) simplified age- and sex-specific
 * z-score cutoff approximations for BMI-for-Age and Height-for-Age (DepEd SF8).
 */
interface WhoAgeThreshold {
  age: number;
  bmi: {
    sw: number; // -3 SD
    w: number;  // -2 SD
    ow: number; // +1 SD
    ob: number; // +2 SD
  };
  heightCm: {
    ss: number; // -3 SD
    s: number;  // -2 SD
    t: number;  // +2 SD
  };
}

const WHO_BOYS: WhoAgeThreshold[] = [
  { age: 5, bmi: { sw: 12.1, w: 13.0, ow: 16.6, ob: 18.3 }, heightCm: { ss: 96.1, s: 100.7, t: 119.2 } },
  { age: 6, bmi: { sw: 12.1, w: 13.0, ow: 16.8, ob: 18.5 }, heightCm: { ss: 101.2, s: 106.1, t: 125.8 } },
  { age: 7, bmi: { sw: 12.3, w: 13.1, ow: 17.0, ob: 19.0 }, heightCm: { ss: 106.0, s: 111.2, t: 132.2 } },
  { age: 8, bmi: { sw: 12.4, w: 13.3, ow: 17.4, ob: 19.7 }, heightCm: { ss: 110.6, s: 116.0, t: 138.6 } },
  { age: 9, bmi: { sw: 12.6, w: 13.5, ow: 17.9, ob: 20.5 }, heightCm: { ss: 114.9, s: 120.5, t: 144.6 } },
  { age: 10, bmi: { sw: 12.8, w: 13.7, ow: 18.5, ob: 21.4 }, heightCm: { ss: 119.1, s: 125.0, t: 150.5 } },
  { age: 11, bmi: { sw: 13.1, w: 14.1, ow: 19.2, ob: 22.5 }, heightCm: { ss: 123.5, s: 129.7, t: 156.6 } },
  { age: 12, bmi: { sw: 13.4, w: 14.5, ow: 19.9, ob: 23.6 }, heightCm: { ss: 128.4, s: 134.9, t: 163.3 } },
  { age: 13, bmi: { sw: 13.8, w: 14.9, ow: 20.8, ob: 24.8 }, heightCm: { ss: 134.1, s: 141.0, t: 171.0 } },
  { age: 14, bmi: { sw: 14.3, w: 15.5, ow: 21.8, ob: 25.9 }, heightCm: { ss: 140.4, s: 147.8, t: 178.6 } },
  { age: 15, bmi: { sw: 14.7, w: 16.0, ow: 22.7, ob: 27.0 }, heightCm: { ss: 146.0, s: 153.4, t: 184.4 } },
  { age: 16, bmi: { sw: 15.1, w: 16.5, ow: 23.5, ob: 27.9 }, heightCm: { ss: 150.1, s: 157.4, t: 188.4 } },
  { age: 17, bmi: { sw: 15.4, w: 16.9, ow: 24.3, ob: 28.6 }, heightCm: { ss: 152.7, s: 159.9, t: 190.5 } },
  { age: 18, bmi: { sw: 15.7, w: 17.3, ow: 24.9, ob: 29.2 }, heightCm: { ss: 154.0, s: 161.2, t: 191.1 } },
  { age: 19, bmi: { sw: 15.9, w: 17.6, ow: 25.4, ob: 29.7 }, heightCm: { ss: 154.4, s: 161.6, t: 191.4 } },
];

const WHO_GIRLS: WhoAgeThreshold[] = [
  { age: 5, bmi: { sw: 11.8, w: 12.7, ow: 16.9, ob: 18.9 }, heightCm: { ss: 95.2, s: 99.9, t: 118.9 } },
  { age: 6, bmi: { sw: 11.7, w: 12.7, ow: 17.0, ob: 19.2 }, heightCm: { ss: 100.2, s: 105.1, t: 125.4 } },
  { age: 7, bmi: { sw: 11.8, w: 12.7, ow: 17.3, ob: 19.8 }, heightCm: { ss: 105.0, s: 110.3, t: 131.7 } },
  { age: 8, bmi: { sw: 11.9, w: 12.9, ow: 17.7, ob: 20.6 }, heightCm: { ss: 109.7, s: 115.2, t: 138.0 } },
  { age: 9, bmi: { sw: 12.1, w: 13.1, ow: 18.3, ob: 21.5 }, heightCm: { ss: 114.4, s: 120.3, t: 144.6 } },
  { age: 10, bmi: { sw: 12.4, w: 13.5, ow: 19.0, ob: 22.6 }, heightCm: { ss: 119.5, s: 125.8, t: 151.6 } },
  { age: 11, bmi: { sw: 12.7, w: 13.9, ow: 19.9, ob: 23.7 }, heightCm: { ss: 125.1, s: 131.7, t: 158.6 } },
  { age: 12, bmi: { sw: 13.2, w: 14.4, ow: 20.8, ob: 25.0 }, heightCm: { ss: 130.8, s: 137.6, t: 164.8 } },
  { age: 13, bmi: { sw: 13.6, w: 14.9, ow: 21.8, ob: 26.2 }, heightCm: { ss: 135.7, s: 142.5, t: 169.3 } },
  { age: 14, bmi: { sw: 14.0, w: 15.4, ow: 22.7, ob: 27.3 }, heightCm: { ss: 139.2, s: 145.9, t: 172.0 } },
  { age: 15, bmi: { sw: 14.4, w: 15.9, ow: 23.5, ob: 28.2 }, heightCm: { ss: 141.3, s: 147.9, t: 173.4 } },
  { age: 16, bmi: { sw: 14.6, w: 16.2, ow: 24.1, ob: 28.9 }, heightCm: { ss: 142.4, s: 149.0, t: 174.1 } },
  { age: 17, bmi: { sw: 14.7, w: 16.4, ow: 24.5, ob: 29.3 }, heightCm: { ss: 142.9, s: 149.5, t: 174.5 } },
  { age: 18, bmi: { sw: 14.7, w: 16.4, ow: 24.8, ob: 29.5 }, heightCm: { ss: 143.1, s: 149.8, t: 174.7 } },
  { age: 19, bmi: { sw: 14.7, w: 16.5, ow: 25.0, ob: 29.7 }, heightCm: { ss: 143.2, s: 149.9, t: 174.8 } },
];

export function calculateAgeYears(dateOfBirth: string, referenceDate?: string): number {
  if (!dateOfBirth) return 15;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return 15;
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  let age = ref.getFullYear() - dob.getFullYear();
  const monthDiff = ref.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && ref.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(5, Math.min(99, age));
}

export function calculateBmiAndHfa(
  heightCm: number,
  weightKg: number,
  ageYears: number,
  gender: 'Male' | 'Female',
): { bmi: number; bmiStatus: BmiCategory; hfaStatus: HfaCategory } {
  const heightM = heightCm / 100;
  const rawBmi = heightM > 0 ? weightKg / (heightM * heightM) : 0;
  const bmi = Math.round(rawBmi * 100) / 100;

  const table = gender === 'Male' ? WHO_BOYS : WHO_GIRLS;
  const clampedAge = Math.max(5, Math.min(19, Math.round(ageYears)));
  const row = table.find((r) => r.age === clampedAge) ?? table[table.length - 1];

  let bmiStatus: BmiCategory = 'Normal';
  if (bmi < row.bmi.sw) bmiStatus = 'Severely Wasted';
  else if (bmi < row.bmi.w) bmiStatus = 'Wasted';
  else if (bmi <= row.bmi.ow) bmiStatus = 'Normal';
  else if (bmi <= row.bmi.ob) bmiStatus = 'Overweight';
  else bmiStatus = 'Obese';

  let hfaStatus: HfaCategory = 'Normal';
  if (heightCm < row.heightCm.ss) hfaStatus = 'Severely Stunted';
  else if (heightCm < row.heightCm.s) hfaStatus = 'Stunted';
  else if (heightCm <= row.heightCm.t) hfaStatus = 'Normal';
  else hfaStatus = 'Tall';

  return { bmi, bmiStatus, hfaStatus };
}

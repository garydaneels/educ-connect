type Filled = string | null | undefined;

interface StudentLike {
  name?: Filled;
  studentProfile?: {
    presentation?: Filled;
    schoolName?: Filled;
    studyYear?: Filled;
    sectorPreference?: Filled;
    cvPath?: Filled;
    letterPath?: Filled;
    experiences?: string | null;
  } | null;
}

interface ProfessionalLike {
  name?: Filled;
  professionalProfile?: {
    presentation?: Filled;
    sectorPreference?: Filled;
    contractType?: Filled;
    cvPath?: Filled;
    experiences?: string | null;
    qualifications?: string | null;
  } | null;
}

export interface Completeness {
  percent: number;
  missing: string[];
}

function build(checks: [string, boolean][]): Completeness {
  const missing = checks.filter(([, ok]) => !ok).map(([label]) => label);
  const percent = Math.round(((checks.length - missing.length) / checks.length) * 100);
  return { percent, missing };
}

const hasList = (v?: string | null) => !!v && v !== "[]" && v.trim() !== "";

export function studentCompleteness(u: StudentLike): Completeness {
  const p = u.studentProfile;
  return build([
    ["Nom", !!u.name],
    ["Présentation", !!p?.presentation],
    ["École", !!p?.schoolName],
    ["Année d'études", !!p?.studyYear],
    ["Secteur souhaité", !!p?.sectorPreference],
    ["CV", !!p?.cvPath],
    ["Lettre de motivation", !!p?.letterPath],
    ["Expériences", hasList(p?.experiences)],
  ]);
}

export function professionalCompleteness(u: ProfessionalLike): Completeness {
  const p = u.professionalProfile;
  return build([
    ["Nom", !!u.name],
    ["Présentation", !!p?.presentation],
    ["Secteur souhaité", !!p?.sectorPreference],
    ["Type de contrat", !!p?.contractType],
    ["CV", !!p?.cvPath],
    ["Expériences", hasList(p?.experiences)],
    ["Qualifications", hasList(p?.qualifications)],
  ]);
}

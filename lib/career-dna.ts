// Career DNA: the confirmed facts a user approved once, read by CV Studio, Interview Prep, Message Studio and Job Match.
// It is a view over the existing profile (summary, target role, seniority) plus a short list of confirmed facts. No separate database.
import type { CareerFact } from "./cv-studio-state.ts";

export type DnaProfile = { name?: string; targetRole?: string; seniority?: string; professionalSummary?: string; careerDna?: CareerFact[] };
export type Dna = { role: string; seniority: string; summary: string; achievements: string[]; management: string[]; skills: string[]; stories: string[]; all: string[] };

export function readDna(profile: DnaProfile): Dna {
  const facts = Array.isArray(profile.careerDna) ? profile.careerDna : [];
  const by = (k: CareerFact["kind"]) => facts.filter(f => f.kind === k).map(f => f.text);
  const achievements = by("achievement"); const management = by("management"); const skills = by("skill"); const stories = by("story");
  return { role: profile.targetRole?.trim() || "", seniority: profile.seniority?.trim() || "", summary: profile.professionalSummary?.trim() || "", achievements, management, skills, stories, all: [...achievements, ...management, ...stories] };
}
/** Plain lines other tools can use as real evidence (never invented). */
export const dnaEvidenceLines = (profile: DnaProfile) => readDna(profile).all;
/** One confirmed achievement for an outreach message, when the user has not picked a line. */
export const dnaMessageValue = (profile: DnaProfile) => readDna(profile).achievements[0] || "";

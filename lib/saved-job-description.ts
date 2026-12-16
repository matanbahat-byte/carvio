import { extractJobRequirements, requirementCategory } from "./job-requirements.ts";

type DescribedJob = {
  requirements?: string;
  jobDescription?: string;
  requirementEvidence?: { requirement: string; evidence: string; category?: ReturnType<typeof requirementCategory> }[];
};

export function hasSavedJobText(job: DescribedJob) {
  return Boolean(job.requirements?.trim() || job.jobDescription?.trim() || job.requirementEvidence?.length);
}

// Only prefill when we have recognizable requirements. Never replace saved text or evidence.
export function withFetchedJobDescription<T extends DescribedJob>(job: T, description: string): T {
  if (hasSavedJobText(job)) return job;
  const text = description.trim().slice(0, 12000);
  const requirements = extractJobRequirements(text);
  if (!requirements.length) return job;
  return {
    ...job,
    jobDescription: text,
    requirements: requirements.join("\n"),
    requirementEvidence: requirements.map(requirement => ({ requirement, evidence: "", category: requirementCategory(requirement) })),
  };
}

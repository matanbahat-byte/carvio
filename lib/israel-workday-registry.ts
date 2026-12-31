// Employer-published Workday career sites of companies with Israeli teams. Adding a line adds the company to the index.
// Each board is verified by hand: its public job feed returns postings whose primary location is in Israel.
import type { WorkdayBoard } from './workday-jobs.ts';
export const ISRAEL_WORKDAY_BOARDS: readonly WorkdayBoard[] = [
  { tenant: "edwards", host: "wd5", site: "EdwardsCareers", company: "Edwards Lifesciences" },
  { tenant: "salesforce", host: "wd12", site: "External_Career_Site", company: "Salesforce" },
  { tenant: "kla", host: "wd1", site: "Search", company: "KLA" },
  { tenant: "cisco", host: "wd5", site: "Cisco_Careers", company: "Cisco" },
  { tenant: "intel", host: "wd1", site: "External", company: "Intel" },
  { tenant: "nvidia", host: "wd5", site: "NVIDIAExternalCareerSite", company: "NVIDIA" },
  { tenant: "marvell", host: "wd1", site: "MarvellCareers", company: "Marvell" },
  { tenant: "altera", host: "wd1", site: "Altera", company: "Altera" },
  { tenant: "abbott", host: "wd5", site: "abbottcareers", company: "Abbott" },
  { tenant: "generalmotors", host: "wd5", site: "Careers_GM", company: "General Motors" },
  { tenant: "amat", host: "wd1", site: "External", company: "Applied Materials" },
  { tenant: "motorolasolutions", host: "wd5", site: "Careers", company: "Motorola Solutions" },
];

"use client";

import "./card-badge.css";
import { ProfessionDirectory } from "@/components/profession-directory";
import { PublicSearchSignupReturn } from "@/components/public-search-signup-return";
import { WorkspaceAccessGate } from "@/components/workspace-access";
import { WorkspaceShell } from "./_workspace/WorkspaceShell";

export default function Home() {
  return <WorkspaceAccessGate publicDiscovery={<><div className="shell-he"><ProfessionDirectory language="he" featured /></div><div className="shell-en"><ProfessionDirectory language="en" featured /></div></>}><PublicSearchSignupReturn /><WorkspaceShell /></WorkspaceAccessGate>;
}

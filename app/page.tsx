"use client";

import "./card-badge.css";
import { ProfessionDirectory } from "@/components/profession-directory";
import { WorkspaceAccessGate } from "@/components/workspace-access";
import { WorkspaceShell } from "./_workspace/WorkspaceShell";

export default function Home() {
  return <WorkspaceAccessGate publicDiscovery={<><div className="shell-he"><ProfessionDirectory language="he" featured homepage shell /></div><div className="shell-en"><ProfessionDirectory language="en" featured homepage shell /></div></>}><WorkspaceShell /></WorkspaceAccessGate>;
}

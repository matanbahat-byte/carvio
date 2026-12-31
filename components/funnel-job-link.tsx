"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { emitProductEvent } from "@/lib/product-analytics";

/** Indexed search result link. Records the job-open step of the funnel before navigation. */
export function FunnelJobLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return <Link href={href} data-funnel-indexed-job className={className} onClick={() => emitProductEvent("job_opened", { screen: "find" })}>{children}</Link>;
}

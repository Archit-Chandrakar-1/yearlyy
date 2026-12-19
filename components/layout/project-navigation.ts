// Responsibility: the single list of project pages, used by the sidebar, the mobile drawer
// and the header title.
import {
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Home,
  MessageCircle,
  Target,
  Upload,
  type LucideIcon,
} from "lucide-react";

export interface ProjectNavItem {
  /** Route segment after /project/[projectId]/ */
  segment: string;
  label: string;
  icon: LucideIcon;
}

export const PROJECT_NAV_ITEMS: ProjectNavItem[] = [
  { segment: "dashboard", label: "Home", icon: Home },
  { segment: "upload", label: "Upload Data", icon: Upload },
  { segment: "insights", label: "Insights", icon: ChartNoAxesCombined },
  { segment: "career", label: "Career Review", icon: BriefcaseBusiness },
  { segment: "chat", label: "Ask Yearlyy", icon: MessageCircle },
  { segment: "action-plan", label: "Action Plan", icon: Target },
];

/** Returns the page segment of a /project/[projectId]/[segment] path. */
export function getProjectSegment(pathname: string): string | undefined {
  return pathname.split("/")[3];
}

export function getProjectPageTitle(pathname: string): string {
  const segment = getProjectSegment(pathname);
  // The processing page is a step in the flow, so it has a title but no navigation item.
  if (segment === "analysing") return "Analysis";
  return PROJECT_NAV_ITEMS.find((item) => item.segment === segment)?.label ?? "Project";
}

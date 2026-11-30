import type { OnboardingPolicySectionDefinition } from "./onboardingPolicyCatalog";

export type InductionTemplateItem = {
  itemName: string;
  description?: string;
  itemType?: "task" | "document_upload" | "video_watch" | "policy_link" | "external_link";
  resourceUrl?: string;
  requiresDocument?: boolean;
  sectionKey: string;
  sectionLabel: string;
  ownerRole?: string;
  comments?: string;
};

export type InductionTemplate = {
  checklistName: string;
  items: InductionTemplateItem[];
};

export const DEFAULT_INDUCTION_CHECKLIST_NAME = "Employee Checklist & Induction";

const employeeChecklistItems: InductionTemplateItem[] = [
  {
    itemName: "Offer letter",
    description: "HR uploads the signed offer letter.",
    itemType: "document_upload",
    requiresDocument: true,
    sectionKey: "employee_checklist",
    sectionLabel: "Employee Checklist",
    ownerRole: "hr",
  },
  {
    itemName: "Appointment letter",
    description: "HR uploads the appointment letter.",
    itemType: "document_upload",
    requiresDocument: true,
    sectionKey: "employee_checklist",
    sectionLabel: "Employee Checklist",
    ownerRole: "hr",
  },
];

export const buildDefaultInductionTemplate = (
  sections: OnboardingPolicySectionDefinition[]
): InductionTemplate => {
  const sectionItems: InductionTemplateItem[] = sections.flatMap((section) =>
    section.items.map((itemName) => ({
      itemName,
      description: `Acknowledge after reading the ${section.sectionLabel} manual.`,
      itemType: "task" as const,
      sectionKey: section.sectionKey,
      sectionLabel: section.sectionLabel,
      ownerRole: "employee",
    }))
  );

  return {
    checklistName: DEFAULT_INDUCTION_CHECKLIST_NAME,
    items: [...employeeChecklistItems, ...sectionItems].map((item, index) => ({
      ...item,
      itemType: item.itemType || "task",
      orderIndex: index + 1,
    })) as InductionTemplateItem[],
  };
};

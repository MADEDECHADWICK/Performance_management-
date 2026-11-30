export type OnboardingPolicySectionDefinition = {
  sectionKey: string;
  sectionLabel: string;
  summary: string;
  orderIndex: number;
  items: string[];
};

export const DEFAULT_ONBOARDING_POLICY_SECTIONS: OnboardingPolicySectionDefinition[] = [
  {
    sectionKey: "firm_orientation",
    sectionLabel: "About the Firm",
    summary:
      "Read the firm profile manual and acknowledge each area covered in it.",
    orderIndex: 1,
    items: [
      "History of the firm",
      "Vision",
      "Mission",
      "Firm’s Services",
      "Organization structure and departments",
      "Introduction to the management team (Partners and Team leaders)",
    ],
  },
  {
    sectionKey: "firm_culture",
    sectionLabel: "Firm’s culture",
    summary:
      "Read the firm culture manual and acknowledge each area it covers.",
    orderIndex: 2,
    items: [
      "Firm’s culture",
      "Culture manual",
      "Time management",
      "Dress code",
      "Email & Phone etiquette",
      "Brand book and brand guidelines",
      "Laptop policy",
    ],
  },
  {
    sectionKey: "hr_policies",
    sectionLabel: "HR Policies",
    summary:
      "Read the HR policy manual and acknowledge each policy it covers.",
    orderIndex: 3,
    items: [
      "Recruitment & Selection procedure",
      "Employee onboarding procedure",
      "Employee attendance and time management",
      "Staff training procedure",
      "Timesheets and workflow management system (Xero Practice Manager)",
      "Staff disciplinary procedure",
      "Leave management procedure",
      "Leave management system (Wingubox)",
      "Employee separation procedure",
      "Data Protection policy",
      "Confidentiality and Non-disclosure policy",
      "Anti-Money Laundering policy",
      "Sexual Harassment Policy",
    ],
  },
  {
    sectionKey: "finance_policies",
    sectionLabel: "Finance procedures",
    summary:
      "Read the finance procedures manual and acknowledge each procedure.",
    orderIndex: 4,
    items: [
      "Travel allowances and Expenses Policy",
      "Petty cash management policy",
      "Disbursement policy",
    ],
  },
  {
    sectionKey: "performance_management",
    sectionLabel: "Performance Management",
    summary:
      "Read the performance management manual and acknowledge each area.",
    orderIndex: 5,
    items: [
      "Key Performance Indicators",
      "Performance Appraisals",
      "Rewards and performance consequence management",
      "Performance Management policy",
      "Performance Management system (Assessteam)",
    ],
  },
];

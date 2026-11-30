import { api } from "./client";

export interface OnboardingPolicyDocument {
  id: number;
  fileName: string;
  filePath: string;
  mimeType?: string | null;
}

export interface OnboardingPolicySection {
  id: number;
  sectionKey: string;
  sectionLabel: string;
  summary: string | null;
  orderIndex: number;
  items: string[];
  documentId: number | null;
  document?: OnboardingPolicyDocument | null;
  createdAt: string;
  updatedAt: string;
}

export interface OnboardingPolicySectionsResponse {
  sections: OnboardingPolicySection[];
}

export interface UpdateOnboardingPolicySectionInput {
  sectionLabel?: string;
  summary?: string | null;
  orderIndex?: number;
  items?: string[];
}

const onboardingPoliciesAPI = {
  list: () => api.get<OnboardingPolicySectionsResponse>("/onboarding-policies"),
  getSection: (sectionKey: string) =>
    api.get<OnboardingPolicySection>(`/onboarding-policies/sections/${sectionKey}`),
  updateSection: (sectionKey: string, payload: UpdateOnboardingPolicySectionInput) =>
    api.patch<OnboardingPolicySection>(`/onboarding-policies/sections/${sectionKey}`, payload),
  attachSectionDocument: (sectionKey: string, documentId: number) =>
    api.patch<OnboardingPolicySection>(`/onboarding-policies/sections/${sectionKey}/document`, {
      documentId,
    }),
};

export default onboardingPoliciesAPI;

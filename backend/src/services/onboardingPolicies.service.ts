import prisma from "../prisma";
import { createAudit } from "../utils/audit";
import { DEFAULT_ONBOARDING_POLICY_SECTIONS } from "./onboardingPolicyCatalog";

export interface OnboardingPolicyAuthContext {
  userId: number;
  profileId: number;
  roles?: string[];
}

export interface UpdateOnboardingPolicySectionInput {
  sectionLabel?: string;
  summary?: string | null;
  orderIndex?: number;
  items?: string[];
}

const toItems = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map((item) => String(item || "").trim()).filter(Boolean)
    : [];

class OnboardingPoliciesServiceImpl {
  private isPrivileged(auth: OnboardingPolicyAuthContext) {
    const roles = (auth.roles ?? []).map((role) =>
      String(role || "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_")
    );
    return roles.includes("super_admin") || roles.includes("hr");
  }

  async ensureDefaultSections() {
    const existing = await prisma.onboardingPolicySection.findMany({
      select: { sectionKey: true },
    });
    const existingKeys = new Set(existing.map((row) => row.sectionKey));
    const missing = DEFAULT_ONBOARDING_POLICY_SECTIONS.filter(
      (definition) => !existingKeys.has(definition.sectionKey)
    );
    if (!missing.length) return;

    await prisma.onboardingPolicySection.createMany({
      data: missing.map((definition) => ({
        sectionKey: definition.sectionKey,
        sectionLabel: definition.sectionLabel,
        summary: definition.summary,
        orderIndex: definition.orderIndex,
        items: definition.items,
      })),
      skipDuplicates: true,
    });
  }

  private selectSection() {
    return {
      id: true,
      sectionKey: true,
      sectionLabel: true,
      summary: true,
      orderIndex: true,
      items: true,
      documentId: true,
      createdAt: true,
      updatedAt: true,
      document: {
        select: {
          id: true,
          fileName: true,
          filePath: true,
          mimeType: true,
        },
      },
    } as const;
  }

  private normalizeSection(row: any) {
    return { ...row, items: toItems(row.items) };
  }

  async list(_auth: OnboardingPolicyAuthContext) {
    await this.ensureDefaultSections();
    const sections = await prisma.onboardingPolicySection.findMany({
      orderBy: [{ orderIndex: "asc" }, { sectionLabel: "asc" }],
      select: this.selectSection(),
    });
    return sections.map((section) => this.normalizeSection(section));
  }

  async getBySectionKey(sectionKey: string, _auth: OnboardingPolicyAuthContext) {
    await this.ensureDefaultSections();
    const section = await prisma.onboardingPolicySection.findUnique({
      where: { sectionKey },
      select: this.selectSection(),
    });
    if (!section) {
      const err = new Error("Onboarding policy section not found");
      (err as any).statusCode = 404;
      throw err;
    }
    return this.normalizeSection(section);
  }

  async updateSection(
    sectionKey: string,
    input: UpdateOnboardingPolicySectionInput,
    auth: OnboardingPolicyAuthContext
  ) {
    if (!this.isPrivileged(auth)) {
      const err = new Error("Forbidden");
      (err as any).statusCode = 403;
      throw err;
    }
    await this.ensureDefaultSections();

    const existing = await prisma.onboardingPolicySection.findUnique({
      where: { sectionKey },
      select: { id: true },
    });
    if (!existing) {
      const err = new Error("Onboarding policy section not found");
      (err as any).statusCode = 404;
      throw err;
    }

    const items = Array.isArray(input.items)
      ? input.items.map((item) => String(item || "").trim()).filter(Boolean)
      : undefined;

    const updated = await prisma.onboardingPolicySection.update({
      where: { sectionKey },
      data: {
        sectionLabel:
          input.sectionLabel === undefined
            ? undefined
            : String(input.sectionLabel || "").trim() || undefined,
        summary:
          input.summary === undefined ? undefined : String(input.summary || "").trim() || null,
        orderIndex:
          input.orderIndex === undefined || !Number.isFinite(Number(input.orderIndex))
            ? undefined
            : Number(input.orderIndex),
        items: items === undefined ? undefined : items,
      },
      select: this.selectSection(),
    });

    await createAudit({
      action: "update_onboarding_policy_section",
      entity_type: "OnboardingPolicySection",
      entity_id: updated.id,
      user_id: auth.userId,
      metadata: { sectionKey },
    }).catch(() => null);

    return this.normalizeSection(updated);
  }

  async attachSectionDocument(
    sectionKey: string,
    documentId: number,
    auth: OnboardingPolicyAuthContext
  ) {
    if (!this.isPrivileged(auth)) {
      const err = new Error("Forbidden");
      (err as any).statusCode = 403;
      throw err;
    }
    await this.ensureDefaultSections();

    const [section, document] = await Promise.all([
      prisma.onboardingPolicySection.findUnique({
        where: { sectionKey },
        select: { id: true },
      }),
      prisma.document.findUnique({ where: { id: documentId }, select: { id: true } }),
    ]);
    if (!section) {
      const err = new Error("Onboarding policy section not found");
      (err as any).statusCode = 404;
      throw err;
    }
    if (!document) {
      const err = new Error("Document not found");
      (err as any).statusCode = 404;
      throw err;
    }

    const updated = await prisma.onboardingPolicySection.update({
      where: { sectionKey },
      data: { documentId },
      select: this.selectSection(),
    });

    await createAudit({
      action: "attach_onboarding_policy_section_document",
      entity_type: "OnboardingPolicySection",
      entity_id: updated.id,
      user_id: auth.userId,
      metadata: { sectionKey, documentId },
    }).catch(() => null);

    return this.normalizeSection(updated);
  }
}

export const OnboardingPoliciesService = new OnboardingPoliciesServiceImpl();

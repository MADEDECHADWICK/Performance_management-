import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import PageLoader from "@/components/ui/page-loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import documentsAPI from "@/lib/api/documents";
import DocumentPreviewDialog from "@/components/DocumentPreviewDialog";
import onboardingPoliciesAPI, {
  type OnboardingPolicySection,
} from "@/lib/api/onboardingPolicies";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { BookOpen, FileText, Pencil, Upload } from "lucide-react";

type SectionFormState = {
  sectionLabel: string;
  summary: string;
  orderIndex: string;
  itemsText: string;
};

const toFormState = (section: OnboardingPolicySection): SectionFormState => ({
  sectionLabel: section.sectionLabel,
  summary: section.summary || "",
  orderIndex: String(section.orderIndex ?? 0),
  itemsText: section.items.join("\n"),
});

export default function OnboardingPolicies() {
  const { toast } = useToast();
  const { isHR, isAdmin } = useAuth();
  const canManage = isHR || isAdmin;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sections, setSections] = useState<OnboardingPolicySection[]>([]);
  const [editingSection, setEditingSection] = useState<OnboardingPolicySection | null>(null);
  const [form, setForm] = useState<SectionFormState>({
    sectionLabel: "",
    summary: "",
    orderIndex: "0",
    itemsText: "",
  });
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [previewSection, setPreviewSection] = useState<OnboardingPolicySection | null>(null);

  const totalItems = useMemo(
    () => sections.reduce((sum, section) => sum + section.items.length, 0),
    [sections]
  );

  const loadSections = async () => {
    setLoading(true);
    try {
      const response = await onboardingPoliciesAPI.list();
      setSections(response.sections || []);
    } catch (error: any) {
      toast({
        title: "Unable to load policy library",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSections();
  }, []);

  const openEdit = (section: OnboardingPolicySection) => {
    setEditingSection(section);
    setForm(toFormState(section));
  };

  const handleSave = async () => {
    if (!editingSection) return;
    setSaving(true);
    try {
      await onboardingPoliciesAPI.updateSection(editingSection.sectionKey, {
        sectionLabel: form.sectionLabel.trim(),
        summary: form.summary.trim() || null,
        orderIndex: Number(form.orderIndex || 0),
        items: form.itemsText
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
      });
      await loadSections();
      setEditingSection(null);
      toast({
        title: "Section updated",
        description: "Future onboarding checklists will use the updated items.",
      });
    } catch (error: any) {
      toast({
        title: "Unable to update section",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadManual = async (section: OnboardingPolicySection, file: File) => {
    try {
      setUploadingKey(section.sectionKey);
      const upload = await documentsAPI.uploadFile(file, {
        documentType: "onboarding_policy_manual",
        entityType: "OnboardingPolicySection",
        entityId: section.id,
        accessLevel: "employee",
        isRequired: true,
        description: `${section.sectionLabel} section manual`,
      });
      const documentId = (upload as any)?.id ?? (upload as any)?.data?.id;
      if (!documentId) throw new Error("Upload succeeded but document id was missing.");
      await onboardingPoliciesAPI.attachSectionDocument(section.sectionKey, documentId);
      await loadSections();
      toast({
        title: "Manual uploaded",
        description: `${section.sectionLabel} now uses this document.`,
      });
    } catch (error: any) {
      toast({
        title: "Manual upload failed",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-3xl font-bold tracking-tight">Onboarding Policy Library</h2>
            <p className="text-muted-foreground">
              One manual per section. Employees read the manual and acknowledge each item.
            </p>
          </div>
          <Badge variant="outline">{totalItems} checklist items</Badge>
        </div>

        {loading ? (
          <PageLoader message="Loading policy library..." minHeightClassName="min-h-[30vh]" />
        ) : (
          <div className="space-y-5">
            {sections.map((section) => (
              <Card key={section.sectionKey} className="overflow-hidden border-border/70 shadow-sm">
                <CardHeader className="bg-muted/30">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <CardTitle className="flex items-center gap-2 text-xl">
                        <BookOpen className="h-5 w-5 text-primary" />
                        {section.sectionLabel}
                      </CardTitle>
                      <CardDescription>
                        {section.summary || "Section manual and acknowledgement items."}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{section.items.length} items</Badge>
                      {canManage && (
                        <Button size="sm" variant="outline" onClick={() => openEdit(section)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit section
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/20 p-3">
                    <div className="flex items-center gap-2 text-sm">
                      <FileText className="h-4 w-4 text-primary" />
                      <span className="font-medium">
                        {section.document?.fileName || "No manual uploaded yet"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {section.document && (
                        <Button size="sm" variant="outline" onClick={() => setPreviewSection(section)}>
                          Preview manual
                        </Button>
                      )}
                      {canManage && (
                        <label className="inline-flex items-center">
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                            className="hidden"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void handleUploadManual(section, file);
                              event.currentTarget.value = "";
                            }}
                          />
                          <Button size="sm" asChild disabled={uploadingKey === section.sectionKey}>
                            <span>
                              <Upload className="mr-2 h-4 w-4" />
                              {uploadingKey === section.sectionKey
                                ? "Uploading..."
                                : section.document
                                  ? "Replace manual"
                                  : "Upload manual"}
                            </span>
                          </Button>
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {section.items.map((item, index) => (
                      <div
                        key={`${section.sectionKey}-${index}`}
                        className="flex items-start gap-2 rounded-lg border border-border/60 px-3 py-2 text-sm"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                          {index + 1}
                        </span>
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={Boolean(editingSection)} onOpenChange={(open) => !open && setEditingSection(null)}>
          <DialogContent className="w-[95vw] sm:max-w-[680px]">
            <DialogHeader>
              <DialogTitle>Edit section</DialogTitle>
              <DialogDescription>
                Update the section title and one item per line. Existing checklists keep their snapshot.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
                <div className="grid gap-2">
                  <Label>Section title</Label>
                  <Input
                    value={form.sectionLabel}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, sectionLabel: event.target.value }))
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Order</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.orderIndex}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, orderIndex: event.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Summary</Label>
                <Input
                  value={form.summary}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, summary: event.target.value }))
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label>Checklist items (one per line)</Label>
                <Textarea
                  rows={14}
                  value={form.itemsText}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, itemsText: event.target.value }))
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingSection(null)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : "Save section"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <DocumentPreviewDialog
          open={Boolean(previewSection)}
          onOpenChange={(open) => !open && setPreviewSection(null)}
          title={previewSection?.sectionLabel || "Section manual"}
          documentId={previewSection?.document?.id}
          filePath={previewSection?.document?.filePath}
          fileName={previewSection?.document?.fileName}
        />
      </div>
    </DashboardLayout>
  );
}

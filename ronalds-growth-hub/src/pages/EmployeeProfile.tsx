import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import PageLoader from '@/components/ui/page-loader';
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { User, Briefcase, Award, Calendar, Phone, Mail, ClipboardCheck, CheckCircle2, Upload, FileText } from "lucide-react";
import documentsAPI from "@/lib/api/documents";
import DocumentPreviewDialog from "@/components/DocumentPreviewDialog";
import { useAuth } from "@/contexts/AuthContext";

interface DepartmentOption {
  id: number;
  name: string;
}

interface ManagerOption {
  id: number;
  firstName?: string;
  lastName?: string;
  positionTitle?: string;
}

interface ChecklistItem {
  id: number;
  itemName: string;
  description?: string | null;
  sectionKey?: string | null;
  sectionLabel?: string | null;
  ownerRole?: string | null;
  itemType?: string | null;
  resourceUrl?: string | null;
  comments?: string | null;
  employeeNote?: string | null;
  requiresDocument?: boolean;
  documentId?: number | null;
  isCompleted?: boolean;
  document?: {
    id?: number;
    fileName?: string | null;
    filePath?: string | null;
    verificationStatus?: "pending" | "verified" | "rejected" | null;
    rejectionReason?: string | null;
  } | null;
}

interface ChecklistDetail {
  id: number;
  checklistName?: string;
  status?: string;
  completionPercent?: number;
  employeeAcknowledgedAt?: string | null;
  hrSignedOffAt?: string | null;
  hrSignoffNotes?: string | null;
  items?: ChecklistItem[];
}

interface OnboardingCaseRecord {
  id: number;
  status?: string | null;
  reviewStatus?: string | null;
  reviewNote?: string | null;
  submittedAt?: string | null;
  documentsSubmittedAt?: string | null;
  reviewedAt?: string | null;
  inductionChecklist?: { id: number } | null;
}

interface EmployeeProfileRecord {
  id: number;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  email?: string;
  phoneNumber?: string;
  idNumber?: string | null;
  nationalInsuranceNumber?: string | null;
  kraPin?: string | null;
  nssfNumber?: string | null;
  dateOfBirth?: string | null;
  postalAddress?: string | null;
  postalCode?: string | null;
  alternativeContact?: string | null;
  maritalStatus?: string | null;
  children?: any;
  numberOfChildren?: number | null;
  emergencyContacts?: any;
  beneficiaryContacts?: any;
  bankDetails?: any;
  helbLoan?: any;
  professionalMemberships?: any;
  residentialDetails?: any;
  otherPersonalDisclosures?: any;
  positionTitle?: string;
  hireDate?: string | null;
  departmentId?: number | null;
  managerId?: number | null;
  status?: string;
  department?: {
    name?: string;
  } | null;
  role?: {
    id?: number;
    name?: string;
    billingRate?: number;
  } | null;
}

interface ProfileUpdatePayload {
  firstName: string;
  middleName?: string | null;
  lastName: string;
  phoneNumber: string;
  idNumber?: string | null;
  nationalInsuranceNumber?: string | null;
  kraPin?: string | null;
  nssfNumber?: string | null;
  dateOfBirth?: string | null;
  postalAddress?: string | null;
  postalCode?: string | null;
  alternativeContact?: string | null;
  maritalStatus?: string | null;
  children?: any;
  numberOfChildren?: number | null;
  emergencyContacts?: any;
  beneficiaryContacts?: any;
  bankDetails?: any;
  helbLoan?: any;
  professionalMemberships?: any;
  residentialDetails?: any;
  otherPersonalDisclosures?: any;
  positionTitle?: string;
  hireDate?: string | null;
  departmentId?: number | null;
  managerId?: number | null;
}

const isDocumentChecklistItem = (item: ChecklistItem) =>
  item.itemType === "document_upload" ||
  Boolean(item.requiresDocument) ||
  item.sectionKey === "employee_checklist" ||
  item.sectionKey === "employee_file";

const groupInductionSections = (items: ChecklistItem[]) => {
  const groups = new Map<
    string,
    { sectionKey: string; sectionLabel: string; items: ChecklistItem[] }
  >();
  items.forEach((item) => {
    const sectionKey = String(item.sectionKey || "general");
    const sectionLabel = String(item.sectionLabel || "General");
    if (!groups.has(sectionKey)) {
      groups.set(sectionKey, { sectionKey, sectionLabel, items: [] });
    }
    groups.get(sectionKey)!.items.push(item);
  });
  return Array.from(groups.values());
};

const EMPTY_PROFILE: EmployeeProfileRecord = {
  id: 0,
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
  idNumber: "",
  nationalInsuranceNumber: "",
  kraPin: "",
  nssfNumber: "",
  dateOfBirth: "",
  postalAddress: "",
  postalCode: "",
  alternativeContact: "",
  maritalStatus: "",
  children: [],
  numberOfChildren: 0,
  emergencyContacts: [],
  beneficiaryContacts: [],
  bankDetails: {},
  helbLoan: {},
  professionalMemberships: [],
  residentialDetails: {},
  otherPersonalDisclosures: {},
  positionTitle: "",
  hireDate: null,
  departmentId: null,
  managerId: null,
  status: "active",
  department: null,
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) return error.message;
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
  ) {
    return String((error as { message?: string }).message);
  }
  return fallback;
};

export default function EmployeeProfile() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { user, isLoading: authLoading, isHR, isAdmin, refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<EmployeeProfileRecord>(EMPTY_PROFILE);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [isHRAdmin, setIsHRAdmin] = useState(false);
  const [isViewingOther, setIsViewingOther] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistDetail | null>(null);
  const [onboardingCase, setOnboardingCase] = useState<OnboardingCaseRecord | null>(null);
  const [checklistLoading, setChecklistLoading] = useState(false);
  const [checklistActionBusy, setChecklistActionBusy] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("personal");
  const [manualPreview, setManualPreview] = useState<{
    title: string;
    documentId?: number | null;
    filePath?: string | null;
    fileName?: string | null;
  } | null>(null);
  const [submittingOnboarding, setSubmittingOnboarding] = useState(false);
  const [submittingDocuments, setSubmittingDocuments] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState<"documents" | "policies">("documents");
  const [documentNoteDrafts, setDocumentNoteDrafts] = useState<Record<number, string>>({});
  const [savingNoteItemId, setSavingNoteItemId] = useState<number | null>(null);
  const [personalDocuments, setPersonalDocuments] = useState<any[]>([]);
  const [personalDocsLoading, setPersonalDocsLoading] = useState(false);
  const [documentUploadKey, setDocumentUploadKey] = useState<string | null>(null);
  const [academicQualification, setAcademicQualification] = useState("KCSE certificate");
  const [pendingPolicyCompletions, setPendingPolicyCompletions] = useState<Record<number, boolean>>({});
  const [savingPolicyAcks, setSavingPolicyAcks] = useState(false);

  useEffect(() => {
    const requestedTab = String(searchParams.get("tab") || "")
      .trim()
      .toLowerCase();
    const allowedTabs = new Set(["personal", "career", "performance", "onboarding"]);
    if (allowedTabs.has(requestedTab)) {
      setActiveTab(requestedTab);
      return;
    }
    setActiveTab("personal");
  }, [searchParams]);

  const loadChecklist = useCallback(async (profileId: number) => {
    try {
      setChecklistLoading(true);
      const list = await apiFetch("GET", `/onboarding?profileId=${profileId}&page=1&pageSize=1`);
      const records = list?.data || list?.records || list || [];
      const onboarding = Array.isArray(records) ? records[0] : records?.[0];
      setOnboardingCase(onboarding || null);
      setOnboardingStep(onboarding?.documentsSubmittedAt ? "policies" : "documents");
      const checklistId = onboarding?.inductionChecklist?.id;
      if (!checklistId) {
        setChecklist(null);
        return;
      }
      const fullChecklist = await apiFetch("GET", `/induction-checklist/${checklistId}`);
      setChecklist(fullChecklist?.data ?? fullChecklist);
    } catch (error) {
      console.error("Error loading checklist", error);
      setChecklist(null);
    } finally {
      setChecklistLoading(false);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      if (!user) {
        navigate("/auth");
        return;
      }

      // Check if user is HR/Admin
      const hasHRAdminRole = isHR || isAdmin;
      setIsHRAdmin(hasHRAdminRole);

      // Check if viewing another employee's profile
      const viewingProfileId = searchParams.get("id");
      const currentProfileId = user.profile_id ?? user.profileId ?? user.profile?.id;
      setIsViewingOther(
        !!viewingProfileId && Number(viewingProfileId) !== Number(currentProfileId)
      );

      const data = viewingProfileId
        ? await apiFetch<EmployeeProfileRecord>('GET', `/profiles/${viewingProfileId}`)
        : await apiFetch<EmployeeProfileRecord>('GET', `/profiles/email/${encodeURIComponent(user.email)}`);
      setProfile(data);
      if (data?.id) {
        await loadChecklist(data.id);
      }

      // Load departments and managers if HR/Admin viewing another employee
      if (hasHRAdminRole && viewingProfileId) {
        const depts = await apiFetch<DepartmentOption[]>('GET', '/departments');
        setDepartments(Array.isArray(depts) ? depts : []);

        // Load all employees for manager selection (exclude current employee)
        const allEmployees = await apiFetch<ManagerOption[]>('GET', `/profiles`);
        const managerRows = Array.isArray(allEmployees) ? allEmployees : [];
        setManagers(managerRows.filter((item) => item.id !== data.id));
      }
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Error loading profile",
        description: getErrorMessage(error, "Failed to load profile."),
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isHR, loadChecklist, navigate, searchParams, toast, user]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    loadProfile();
  }, [authLoading, user, navigate, loadProfile]);

  useEffect(() => {
    if (!checklist) return;
    const items = checklist.items || [];

    const drafts: Record<number, string> = {};
    items
      .filter(
        (item) =>
          isDocumentChecklistItem(item) &&
          String(item.ownerRole || "hr").toLowerCase() === "employee"
      )
      .forEach((item) => {
        drafts[item.id] = item.employeeNote || "";
      });
    setDocumentNoteDrafts(drafts);
  }, [checklist]);

  const handleCompleteChecklistItem = async (checklistId: number, itemId: number) => {
    try {
      setChecklistActionBusy(`complete:${itemId}`);
      await apiFetch("PATCH", `/induction-checklist/${checklistId}/items/${itemId}/complete`);
      await loadChecklist(profile.id);
      await refreshUser();
      toast({
        title: "Checklist updated",
        description: "Item marked as complete.",
      });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Unable to complete item",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setChecklistActionBusy(null);
    }
  };

  const handleSavePolicyAcknowledgements = async () => {
    if (!checklist) return;
    const ids = Object.entries(pendingPolicyCompletions)
      .filter(([, checked]) => checked)
      .map(([id]) => Number(id))
      .filter((id) => Number.isFinite(id));

    if (!ids.length) return;

    try {
      setSavingPolicyAcks(true);
      for (const itemId of ids) {
        await apiFetch(
          "PATCH",
          `/induction-checklist/${checklist.id}/items/${itemId}/complete`
        );
      }
      setPendingPolicyCompletions({});
      await loadChecklist(profile.id);
      await refreshUser();
      toast({
        title: "Acknowledgements saved",
        description: `${ids.length} policy item(s) marked as read.`,
      });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Unable to save acknowledgements",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setSavingPolicyAcks(false);
    }
  };

  const handleAttachChecklistDocument = async (
    checklistId: number,
    itemId: number,
    file: File
  ) => {
    try {
      setChecklistActionBusy(`upload:${itemId}`);
      const upload = await documentsAPI.uploadFile(file, {
        documentType: "onboarding_checklist",
        entityType: "InductionChecklist",
        entityId: checklistId,
        accessLevel: "employee",
        isRequired: true,
        description: `Checklist item document`,
      });

      const documentId = (upload as any)?.id ?? (upload as any)?.data?.id;
      if (!documentId) {
        throw new Error("Upload succeeded but document id was missing.");
      }

      await apiFetch(
        "PATCH",
        `/induction-checklist/${checklistId}/items/${itemId}/document`,
        { documentId }
      );
      await apiFetch(
        "PATCH",
        `/induction-checklist/${checklistId}/items/${itemId}/complete`
      );

      await loadChecklist(profile.id);
      await refreshUser();
      toast({
        title: "Document uploaded",
        description: "The checklist item is now complete.",
      });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Document upload failed",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setChecklistActionBusy(null);
    }
  };

  const handleSaveDocumentNote = async (itemId: number) => {
    if (!checklist) return;
    try {
      setSavingNoteItemId(itemId);
      await apiFetch(
        "PATCH",
        `/induction-checklist/${checklist.id}/items/${itemId}/employee-note`,
        { note: documentNoteDrafts[itemId] || "" }
      );
      await loadChecklist(profile.id);
      toast({
        title: "Note saved",
        description: "HR will see this note when reviewing your documents.",
      });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Unable to save note",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setSavingNoteItemId(null);
    }
  };

  const handleSubmitDocuments = async () => {
    if (!onboardingCase?.id) return;
    try {
      setSubmittingDocuments(true);
      await apiFetch("POST", `/onboarding/${onboardingCase.id}/submit-documents`);
      await loadChecklist(profile.id);
      await refreshUser();
      setOnboardingStep("policies");
      toast({
        title: "Documents sent to HR",
        description:
          "You can still return to upload missing documents. Step 2 is now unlocked.",
      });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Unable to submit documents",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setSubmittingDocuments(false);
    }
  };

  const handleSubmitOnboarding = async () => {
    if (!onboardingCase?.id) return;
    try {
      setSubmittingOnboarding(true);
      await apiFetch("POST", `/onboarding/${onboardingCase.id}/submit`);
      await loadChecklist(profile.id);
      await refreshUser();
      toast({
        title: "Assessment sent to HR",
        description: "Your documents, notes, and policy acknowledgements are awaiting HR review.",
      });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Unable to submit onboarding assessment",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setSubmittingOnboarding(false);
    }
  };

  const notifyHrOfOnboardingUpdate = async (message: string) => {
    if (!onboardingCase?.id) return;
    if (String(onboardingCase.reviewStatus || "").toLowerCase() === "approved") return;
    await apiFetch("POST", `/onboarding/${onboardingCase.id}/notify-update`, {
      message,
    }).catch(() => null);
  };

  const loadPersonalDocuments = async (profileId: number) => {
    try {
      setPersonalDocsLoading(true);
      const response = await documentsAPI.list({
        entityType: "Profile",
        entityId: profileId,
        pageSize: 100,
      });
      setPersonalDocuments(response.documents || []);
    } catch (error) {
      console.error("Error loading personal documents", error);
      setPersonalDocuments([]);
    } finally {
      setPersonalDocsLoading(false);
    }
  };

  useEffect(() => {
    if (profile.id) {
      void loadPersonalDocuments(profile.id);
    }
  }, [profile.id]);

  const uploadPersonalDocument = async (
    key: string,
    documentType: string,
    file: File,
    description?: string
  ) => {
    if (!profile.id) return;
    try {
      setDocumentUploadKey(key);
      await documentsAPI.uploadFile(file, {
        documentType,
        entityType: "Profile",
        entityId: profile.id,
        accessLevel: "employee",
        isRequired: false,
        description,
      });
      await loadPersonalDocuments(profile.id);
      await notifyHrOfOnboardingUpdate(
        `${profile.firstName} ${profile.lastName} uploaded or replaced an onboarding document.`
      );
      toast({ title: "Document uploaded", description: "Your document was saved." });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setDocumentUploadKey(null);
    }
  };

  const deletePersonalDocument = async (documentId: number) => {
    try {
      await documentsAPI.delete(documentId);
      if (profile.id) await loadPersonalDocuments(profile.id);
      await notifyHrOfOnboardingUpdate(
        `${profile.firstName} ${profile.lastName} removed an onboarding document.`
      );
      toast({ title: "Document removed" });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Unable to remove document",
        description: getErrorMessage(error, "Please try again."),
      });
    }
  };

  const documentsByType = (documentType: string) =>
    personalDocuments.filter((document) => document.documentType === documentType);
  const latestDocumentByType = (documentType: string) => documentsByType(documentType)[0] || null;
  const academicDocuments = documentsByType("academic_certificate");
  const requiredPersonalDocumentTypes = [
    "cv_resume",
    "certificate_of_good_conduct",
    "national_id",
    "national_insurance",
    "kra_pin",
    "nssf_card",
    "photo",
  ];
  const missingRequiredDocumentCount =
    requiredPersonalDocumentTypes.filter((type) => !latestDocumentByType(type)).length +
    (academicDocuments.length === 0 ? 1 : 0);

  const emergencyContacts =
    Array.isArray(profile.emergencyContacts) && profile.emergencyContacts.length
      ? profile.emergencyContacts
      : Array.from({ length: 3 }, () => ({
          fullName: "",
          phone: "",
          relationship: "",
          physicalAddress: "",
        }));

  const beneficiaryContacts =
    Array.isArray(profile.beneficiaryContacts) && profile.beneficiaryContacts.length
      ? profile.beneficiaryContacts
      : [
          {
            fullName: "",
            phone: "",
            relationship: "",
            proportion: "",
            guardian: "",
          },
        ];

  const children =
    Array.isArray(profile.children) && profile.children.length
      ? profile.children
      : [{ fullName: "", dateOfBirth: "", idNumber: "", gender: "" }];

  const updateChild = (index: number, field: string, value: string) => {
    const next = children.map((child: any) => ({ ...child }));
    next[index] = { ...next[index], [field]: value };
    setProfile({ ...profile, children: next });
  };

  const professionalMemberships =
    Array.isArray(profile.professionalMemberships) && profile.professionalMemberships.length
      ? profile.professionalMemberships
      : [{ body: "", level: "" }];

  const bankDetails = profile.bankDetails || {};
  const helbLoan = profile.helbLoan || {};
  const residentialDetails = profile.residentialDetails || {};
  const disclosures = profile.otherPersonalDisclosures || {};

  const updateEmergencyContact = (index: number, field: string, value: string) => {
    const next = emergencyContacts.map((contact: any) => ({ ...contact }));
    next[index] = { ...next[index], [field]: value };
    setProfile({ ...profile, emergencyContacts: next });
  };

  const updateBeneficiaryContact = (index: number, field: string, value: string) => {
    const next = beneficiaryContacts.map((contact: any) => ({ ...contact }));
    next[index] = { ...next[index], [field]: value };
    setProfile({ ...profile, beneficiaryContacts: next });
  };

  const updateMembership = (index: number, field: string, value: string) => {
    const next = professionalMemberships.map((membership: any) => ({ ...membership }));
    next[index] = { ...next[index], [field]: value };
    setProfile({ ...profile, professionalMemberships: next });
  };

  const updateBankDetails = (field: string, value: string) =>
    setProfile({ ...profile, bankDetails: { ...bankDetails, [field]: value } });

  const updateHelbLoan = (field: string, value: unknown) =>
    setProfile({ ...profile, helbLoan: { ...helbLoan, [field]: value } });

  const updateResidentialDetails = (field: string, value: string) =>
    setProfile({
      ...profile,
      residentialDetails: { ...residentialDetails, [field]: value },
    });

  const updateDisclosure = (field: string, value: unknown) =>
    setProfile({
      ...profile,
      otherPersonalDisclosures: { ...disclosures, [field]: value },
    });

  const renderSimpleDocumentCard = (
    key: string,
    documentType: string,
    title: string,
    description: string
  ) => {
    const document = latestDocumentByType(documentType);
    return (
      <div className="rounded-xl border border-border/70 bg-background p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-medium">{title}</div>
            <p className="text-xs text-muted-foreground">{description}</p>
            {document ? (
              <p className="mt-1 text-xs text-emerald-700">{document.fileName}</p>
            ) : (
              <p className="mt-1 text-xs text-amber-700">Not uploaded</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {document && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void deletePersonalDocument(document.id)}
              >
                Remove
              </Button>
            )}
            <label className="inline-flex items-center">
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadPersonalDocument(key, documentType, file);
                  event.currentTarget.value = "";
                }}
              />
              <Button type="button" size="sm" variant="outline" asChild disabled={documentUploadKey === key}>
                <span>
                  <Upload className="mr-2 h-4 w-4" />
                  {documentUploadKey === key ? "Uploading..." : document ? "Replace" : "Upload"}
                </span>
              </Button>
            </label>
          </div>
        </div>
      </div>
    );
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      
      // Personal fields that anyone can edit (only valid Prisma fields)
      const updateData: ProfileUpdatePayload = {
        firstName: profile.firstName,
        middleName: profile.middleName || null,
        lastName: profile.lastName,
        phoneNumber: profile.phoneNumber || '',
        idNumber: profile.idNumber || null,
        nationalInsuranceNumber: profile.nationalInsuranceNumber || null,
        kraPin: profile.kraPin || null,
        nssfNumber: profile.nssfNumber || null,
        dateOfBirth: profile.dateOfBirth || null,
        postalAddress: profile.postalAddress || null,
        postalCode: profile.postalCode || null,
        alternativeContact: profile.alternativeContact || null,
        maritalStatus: profile.maritalStatus || null,
        children: profile.children || [],
        numberOfChildren:
          profile.numberOfChildren === null || profile.numberOfChildren === undefined
            ? null
            : Number(profile.numberOfChildren),
        emergencyContacts: profile.emergencyContacts || [],
        beneficiaryContacts: profile.beneficiaryContacts || [],
        bankDetails: profile.bankDetails || {},
        helbLoan: profile.helbLoan || {},
        professionalMemberships: profile.professionalMemberships || [],
        residentialDetails: profile.residentialDetails || {},
        otherPersonalDisclosures: profile.otherPersonalDisclosures || {},
      };

      // Only HR/Admin can update email, hire_date, department, position, and manager
      if (isHRAdmin) {
        updateData.positionTitle = profile.positionTitle || '';
        updateData.hireDate = profile.hireDate || null;
        updateData.departmentId = profile.departmentId || null;
        updateData.managerId = profile.managerId || null;
      }

      console.log('Saving profile with data:', updateData);

      const response = await apiFetch<EmployeeProfileRecord>('PATCH', `/profiles/${profile.id}`, updateData);
      
      console.log('Profile saved successfully:', response);
      setProfile(response);
      await notifyHrOfOnboardingUpdate(
        `${profile.firstName} ${profile.lastName} updated personal information during onboarding.`
      );

      toast({
        title: "Profile updated",
        description: "Profile has been updated successfully.",
      });
      
      // Reload to get fresh data
      await loadProfile();
    } catch (error: unknown) {
      console.error('Save error:', error);
      toast({
        variant: "destructive",
        title: "Error saving profile",
        description: getErrorMessage(error, 'Failed to save profile. Please try again.'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <PageLoader message="Loading..." />
      </DashboardLayout>
    );
  }

  const currentViewerProfileId =
    user?.profile_id ?? user?.profileId ?? user?.profile?.id ?? 0;
  const isChecklistSelfView = Number(currentViewerProfileId) === Number(profile.id);

  const checklistItems = checklist?.items || [];
  const documentItems = checklistItems.filter(isDocumentChecklistItem);
  const employeeDocumentItems = documentItems.filter(
    (item) => String(item.ownerRole || "hr").toLowerCase() === "employee"
  );
  const hrDocumentItems = documentItems.filter(
    (item) => String(item.ownerRole || "hr").toLowerCase() !== "employee"
  );
  const inductionItems = checklistItems.filter(
    (item) => !isDocumentChecklistItem(item)
  );
  const employeeInductionItems = inductionItems.filter(
    (item) => String(item.ownerRole || "employee").toLowerCase() === "employee"
  );
  const hrInductionItems = inductionItems.filter(
    (item) => String(item.ownerRole || "").toLowerCase() === "hr"
  );
  const inductionComplete = employeeInductionItems.every(
    (item) => item.isCompleted
  );
  const reviewStatus = String(onboardingCase?.reviewStatus || "draft").toLowerCase();
  const isSubmitted = reviewStatus === "submitted";
  const isApproved = reviewStatus === "approved";
  const isChangesRequested = reviewStatus === "changes_requested";
  const documentsSubmitted = Boolean(onboardingCase?.documentsSubmittedAt);
  const completedPolicies = employeeInductionItems.filter(
    (item) => item.isCompleted
  ).length;
  const policySections = groupInductionSections(employeeInductionItems);
  const documentBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";

  const renderDocumentItem = (item: ChecklistItem) => {
    const isBusy = checklistActionBusy === `upload:${item.id}`;
    const documentPath = item.document?.filePath
      ? `${documentBaseUrl}${item.document.filePath}`
      : "";
    const isHrOwned =
      String(item.ownerRole || "hr").toLowerCase() !== "employee";
    const canUpload =
      (isChecklistSelfView &&
        !isHrOwned &&
        !item.isCompleted &&
        !isSubmitted &&
        !isApproved) ||
      (isHRAdmin && isHrOwned && !isApproved);

    return (
      <div key={item.id} className="rounded-lg border border-border p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{item.itemName}</span>
              <Badge variant="outline" className="text-xs">
                Document
              </Badge>
              {item.isCompleted && (
                <Badge variant="secondary" className="text-xs">
                  Uploaded
                </Badge>
              )}
              {item.document?.verificationStatus && (
                <Badge variant="outline" className="text-xs">
                  {item.document.verificationStatus}
                </Badge>
              )}
            </div>
            {item.description && (
              <p className="text-xs text-muted-foreground">{item.description}</p>
            )}
            {item.comments && (
              <p className="text-xs text-muted-foreground">HR note: {item.comments}</p>
            )}
            {item.employeeNote && !isChecklistSelfView && (
              <p className="text-xs text-amber-700">
                Employee note: {item.employeeNote}
              </p>
            )}
            {documentPath && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <FileText className="h-4 w-4 text-emerald-500" />
                <a className="underline" href={documentPath} target="_blank" rel="noreferrer">
                  Preview
                </a>
                <a className="underline" href={documentPath} download>
                  Download
                </a>
                {item.document?.rejectionReason && (
                  <span className="text-destructive">
                    Rejection reason: {item.document.rejectionReason}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {canUpload && !item.isCompleted && (
              <label className="inline-flex items-center">
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file && checklist) {
                      handleAttachChecklistDocument(checklist.id, item.id, file);
                    }
                    event.currentTarget.value = "";
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  asChild
                  disabled={Boolean(checklistActionBusy)}
                >
                  <span>
                    <Upload className="mr-2 h-4 w-4" />
                    {isBusy ? "Uploading..." : item.documentId ? "Replace" : "Upload"}
                  </span>
                </Button>
              </label>
            )}
            {item.documentId && !item.isCompleted && canUpload && checklist && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleCompleteChecklistItem(checklist.id, item.id)}
                disabled={Boolean(checklistActionBusy)}
              >
                Confirm uploaded
              </Button>
            )}
            {item.isCompleted && (
              <span className="flex items-center gap-1 text-xs text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                Uploaded
              </span>
            )}
            {!item.isCompleted && !isChecklistSelfView && !isHrOwned && (
              <span className="text-xs text-muted-foreground">Employee upload pending</span>
            )}
          </div>
        </div>
        {isChecklistSelfView && !isHrOwned && (
          <div className="mt-3 space-y-2 border-t pt-3">
            <Label className="text-xs">
              Can't provide this yet? Add a note for HR
            </Label>
            <Textarea
              rows={2}
              value={documentNoteDrafts[item.id] ?? item.employeeNote ?? ""}
              onChange={(event) =>
                setDocumentNoteDrafts((previous) => ({
                  ...previous,
                  [item.id]: event.target.value,
                }))
              }
              placeholder="Explain what is missing and when you expect to provide it."
              disabled={isApproved || isSubmitted}
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleSaveDocumentNote(item.id)}
                disabled={
                  savingNoteItemId === item.id || isApproved || isSubmitted
                }
              >
                {savingNoteItemId === item.id ? "Saving..." : "Save note"}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">
            {isViewingOther ? "Employee Profile" : "My Profile"}
          </h1>
          <p className="text-muted-foreground">
            {isViewingOther 
              ? "View and manage employee information" 
              : "Manage your personal information and employment details"}
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="personal">Personal Info</TabsTrigger>
            <TabsTrigger value="career">Employment Details</TabsTrigger>
            <TabsTrigger value="performance">Performance History</TabsTrigger>
            <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
          </TabsList>

          <TabsContent value="personal" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Personal Information
                </CardTitle>
                <CardDescription>Update your personal details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={profile?.firstName || ""}
                      onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="middleName">Middle Name</Label>
                    <Input
                      id="middleName"
                      value={profile?.middleName || ""}
                      onChange={(e) => setProfile({ ...profile, middleName: e.target.value })}
                      placeholder="Optional"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={profile?.lastName || ""}
                      onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email" className="flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Email
                  </Label>
                  <Input 
                    id="email" 
                    type="email" 
                    value={profile?.email || ""} 
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    disabled={!isHRAdmin}
                  />
                  {isHRAdmin && isViewingOther && (
                    <p className="text-sm text-muted-foreground">Edit employee email address</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phoneNumber" className="flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    Mobile No.
                  </Label>
                  <Input 
                    id="phoneNumber" 
                    type="tel" 
                    value={profile?.phoneNumber || ""} 
                    onChange={(e) => setProfile({ ...profile, phoneNumber: e.target.value })}
                    placeholder="Enter mobile number"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="postalAddress">Postal Address</Label>
                    <Input
                      id="postalAddress"
                      value={profile?.postalAddress || ""}
                      onChange={(e) => setProfile({ ...profile, postalAddress: e.target.value })}
                      placeholder="P.O. Box"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="postalCode">Postal Code</Label>
                    <Input
                      id="postalCode"
                      value={profile?.postalCode || ""}
                      onChange={(e) => setProfile({ ...profile, postalCode: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="alternativeContact">Alternative Contact</Label>
                    <Input
                      id="alternativeContact"
                      value={profile?.alternativeContact || ""}
                      onChange={(e) => setProfile({ ...profile, alternativeContact: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dateOfBirth">Date of Birth</Label>
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={profile?.dateOfBirth ? String(profile.dateOfBirth).slice(0, 10) : ""}
                      onChange={(e) => setProfile({ ...profile, dateOfBirth: e.target.value })}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Personal Documents
                </CardTitle>
                <CardDescription>
                  Upload your personal records here. These no longer appear in the onboarding checklist.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {personalDocsLoading ? (
                  <p className="text-sm text-muted-foreground">Loading documents...</p>
                ) : null}

                <div className="grid gap-3 md:grid-cols-2">
                  {renderSimpleDocumentCard("cv", "cv_resume", "CV", "Upload your current CV.")}
                  {renderSimpleDocumentCard(
                    "good-conduct",
                    "certificate_of_good_conduct",
                    "Certificate of Good Conduct",
                    "Upload a valid certificate of good conduct."
                  )}
                  {renderSimpleDocumentCard(
                    "passport-photo",
                    "photo",
                    "Passport-size photo",
                    "Upload a recent passport-size photograph."
                  )}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-border/70 bg-background p-4">
                    <div className="font-medium">Copy of ID</div>
                    <p className="text-xs text-muted-foreground">Enter your ID number and attach the copy.</p>
                    <Input
                      className="mt-3"
                      value={profile.idNumber || ""}
                      onChange={(event) =>
                        setProfile({ ...profile, idNumber: event.target.value })
                      }
                      placeholder="ID number"
                    />
                    {renderSimpleDocumentCard("national-id", "national_id", "ID copy", "Attach the ID copy.")}
                  </div>

                  <div className="rounded-xl border border-border/70 bg-background p-4">
                    <div className="font-medium">National Insurance</div>
                    <p className="text-xs text-muted-foreground">Enter your national insurance number and attach the copy.</p>
                    <Input
                      className="mt-3"
                      value={profile.nationalInsuranceNumber || ""}
                      onChange={(event) =>
                        setProfile({ ...profile, nationalInsuranceNumber: event.target.value })
                      }
                      placeholder="National insurance number"
                    />
                    {renderSimpleDocumentCard(
                      "national-insurance",
                      "national_insurance",
                      "National insurance copy",
                      "Attach the national insurance copy."
                    )}
                  </div>

                  <div className="rounded-xl border border-border/70 bg-background p-4">
                    <div className="font-medium">Tax Identification (KRA, RRA, TIN)</div>
                    <p className="text-xs text-muted-foreground">Enter your tax PIN and upload the tax certificate.</p>
                    <Input
                      className="mt-3"
                      value={profile.kraPin || ""}
                      onChange={(event) => setProfile({ ...profile, kraPin: event.target.value })}
                      placeholder="Tax PIN"
                    />
                    {renderSimpleDocumentCard(
                      "tax-identification",
                      "kra_pin",
                      "Tax certificate",
                      "Attach the tax certificate."
                    )}
                  </div>

                  <div className="rounded-xl border border-border/70 bg-background p-4">
                    <div className="font-medium">National Security Fund</div>
                    <p className="text-xs text-muted-foreground">Enter your fund number and attach the copy.</p>
                    <Input
                      className="mt-3"
                      value={profile.nssfNumber || ""}
                      onChange={(event) => setProfile({ ...profile, nssfNumber: event.target.value })}
                      placeholder="National Security Fund number"
                    />
                    {renderSimpleDocumentCard(
                      "national-security-fund",
                      "nssf_card",
                      "National Security Fund copy",
                      "Attach the fund copy."
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-border/70 bg-background p-4">
                  <div className="font-medium">Academic qualifications</div>
                  <p className="text-xs text-muted-foreground">
                    Add each qualification and its certificate. You can add more than one.
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Select value={academicQualification} onValueChange={setAcademicQualification}>
                      <SelectTrigger className="sm:w-[260px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="KCSE certificate">KCSE certificate</SelectItem>
                        <SelectItem value="Undergraduate">Undergraduate</SelectItem>
                        <SelectItem value="Masters">Masters</SelectItem>
                        <SelectItem value="PhD">PhD</SelectItem>
                        <SelectItem value="Professional certificate">Professional certificate</SelectItem>
                      </SelectContent>
                    </Select>
                    <label className="inline-flex items-center">
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) {
                            void uploadPersonalDocument(
                              `academic-${academicQualification}`,
                              "academic_certificate",
                              file,
                              academicQualification
                            );
                          }
                          event.currentTarget.value = "";
                        }}
                      />
                      <Button type="button" variant="outline" asChild disabled={documentUploadKey?.startsWith("academic-")}>
                        <span>
                          <Upload className="mr-2 h-4 w-4" />
                          Add certificate
                        </span>
                      </Button>
                    </label>
                  </div>
                  <div className="mt-3 space-y-2">
                    {academicDocuments.length === 0 ? (
                      <p className="text-xs text-amber-700">No academic certificates uploaded.</p>
                    ) : (
                      academicDocuments.map((document) => (
                        <div
                          key={document.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                        >
                          <div>
                            <div className="font-medium">
                              {document.description || "Academic certificate"}
                            </div>
                            <div className="text-xs text-muted-foreground">{document.fileName}</div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => void deletePersonalDocument(document.id)}
                          >
                            Remove
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5" />
                  Employee Details Form
                </CardTitle>
                <CardDescription>
                  Additional details from the HR employee details form.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Marital Status</Label>
                    <Select
                      value={profile.maritalStatus || ""}
                      onValueChange={(value) => setProfile({ ...profile, maritalStatus: value })}
                    >
                      <SelectTrigger><SelectValue placeholder="Select marital status" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Single">Single</SelectItem>
                        <SelectItem value="Married">Married</SelectItem>
                        <SelectItem value="Divorced">Divorced</SelectItem>
                        <SelectItem value="Widowed">Widowed</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>No. of Children</Label>
                    <Input
                      type="number"
                      min={0}
                      value={profile.numberOfChildren ?? 0}
                      onChange={(event) =>
                        setProfile({ ...profile, numberOfChildren: Number(event.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="font-medium">Children</div>
                  {children.map((child: any, index: number) => (
                    <div
                      key={`child-${index}`}
                      className="grid gap-2 rounded-xl border p-3 md:grid-cols-[1fr_1fr_1fr_120px_auto]"
                    >
                      <Input placeholder={`Child ${index + 1} full name`} value={child.fullName || ""} onChange={(e) => updateChild(index, "fullName", e.target.value)} />
                      <Input type="date" value={child.dateOfBirth || ""} onChange={(e) => updateChild(index, "dateOfBirth", e.target.value)} />
                      <Input placeholder="ID / Birth Certificate No." value={child.idNumber || ""} onChange={(e) => updateChild(index, "idNumber", e.target.value)} />
                      <Select value={child.gender || ""} onValueChange={(value) => updateChild(index, "gender", value)}>
                        <SelectTrigger><SelectValue placeholder="Gender" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Male">Male</SelectItem>
                          <SelectItem value="Female">Female</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          const next = children.filter((_: any, i: number) => i !== index);
                          setProfile({
                            ...profile,
                            children: next,
                            numberOfChildren: next.length,
                          });
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const next = [
                        ...children,
                        { fullName: "", dateOfBirth: "", idNumber: "", gender: "" },
                      ];
                      setProfile({
                        ...profile,
                        children: next,
                        numberOfChildren: next.length,
                      });
                    }}
                  >
                    Add child
                  </Button>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="font-medium">Emergency contacts (three required)</div>
                    <p className="text-xs text-muted-foreground">Provide three emergency contacts.</p>
                  </div>
                  {emergencyContacts.map((contact: any, index: number) => (
                    <div key={`emergency-${index}`} className="grid gap-2 rounded-xl border p-3 md:grid-cols-4">
                      <Input placeholder={`Full name ${index + 1}`} value={contact.fullName || ""} onChange={(e) => updateEmergencyContact(index, "fullName", e.target.value)} />
                      <Input placeholder="Phone" value={contact.phone || ""} onChange={(e) => updateEmergencyContact(index, "phone", e.target.value)} />
                      <Input placeholder="Relationship" value={contact.relationship || ""} onChange={(e) => updateEmergencyContact(index, "relationship", e.target.value)} />
                      <Input placeholder="Physical address" value={contact.physicalAddress || ""} onChange={(e) => updateEmergencyContact(index, "physicalAddress", e.target.value)} />
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <div className="font-medium">Beneficiary contacts</div>
                  {beneficiaryContacts.map((contact: any, index: number) => (
                    <div
                      key={`beneficiary-${index}`}
                      className="grid gap-2 rounded-xl border p-3 md:grid-cols-[1fr_1fr_1fr_100px_1fr_auto]"
                    >
                      <Input placeholder={`Full name ${index + 1}`} value={contact.fullName || ""} onChange={(e) => updateBeneficiaryContact(index, "fullName", e.target.value)} />
                      <Input placeholder="Phone" value={contact.phone || ""} onChange={(e) => updateBeneficiaryContact(index, "phone", e.target.value)} />
                      <Input placeholder="Relationship" value={contact.relationship || ""} onChange={(e) => updateBeneficiaryContact(index, "relationship", e.target.value)} />
                      <Input placeholder="Proportion %" value={contact.proportion || ""} onChange={(e) => updateBeneficiaryContact(index, "proportion", e.target.value)} />
                      <Input placeholder="Guardian (if under 18)" value={contact.guardian || ""} onChange={(e) => updateBeneficiaryContact(index, "guardian", e.target.value)} />
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setProfile({
                            ...profile,
                            beneficiaryContacts: beneficiaryContacts.filter(
                              (_: any, i: number) => i !== index
                            ),
                          })
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        beneficiaryContacts: [
                          ...beneficiaryContacts,
                          {
                            fullName: "",
                            phone: "",
                            relationship: "",
                            proportion: "",
                            guardian: "",
                          },
                        ],
                      })
                    }
                  >
                    Add beneficiary
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="font-medium">Bank details</div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input placeholder="Bank name" value={bankDetails.bankName || ""} onChange={(e) => updateBankDetails("bankName", e.target.value)} />
                    <Input placeholder="Branch" value={bankDetails.branch || ""} onChange={(e) => updateBankDetails("branch", e.target.value)} />
                    <Input placeholder="Bank code" value={bankDetails.bankCode || ""} onChange={(e) => updateBankDetails("bankCode", e.target.value)} />
                    <Input placeholder="Branch code" value={bankDetails.branchCode || ""} onChange={(e) => updateBankDetails("branchCode", e.target.value)} />
                    <Input placeholder="Account name" value={bankDetails.accountName || ""} onChange={(e) => updateBankDetails("accountName", e.target.value)} />
                    <Input placeholder="Account number" value={bankDetails.accountNumber || ""} onChange={(e) => updateBankDetails("accountNumber", e.target.value)} />
                    <Input placeholder="Bank/Sacco loan amount" value={bankDetails.loanAmount || ""} onChange={(e) => updateBankDetails("loanAmount", e.target.value)} />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="font-medium">HELB Loan</div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Select value={helbLoan.received || ""} onValueChange={(value) => updateHelbLoan("received", value)}>
                      <SelectTrigger><SelectValue placeholder="Received HELB loan?" /></SelectTrigger>
                      <SelectContent><SelectItem value="Yes">Yes</SelectItem><SelectItem value="No">No</SelectItem></SelectContent>
                    </Select>
                    <Select value={helbLoan.fullyPaid || ""} onValueChange={(value) => updateHelbLoan("fullyPaid", value)}>
                      <SelectTrigger><SelectValue placeholder="Fully paid off?" /></SelectTrigger>
                      <SelectContent><SelectItem value="Yes">Yes</SelectItem><SelectItem value="No">No</SelectItem></SelectContent>
                    </Select>
                    <Input placeholder="Outstanding balance" value={helbLoan.balance || ""} onChange={(e) => updateHelbLoan("balance", e.target.value)} />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="font-medium">Professional memberships</div>
                  {professionalMemberships.map((membership: any, index: number) => (
                    <div key={`membership-${index}`} className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row">
                      <Input placeholder="Professional body" value={membership.body || ""} onChange={(e) => updateMembership(index, "body", e.target.value)} />
                      <Input placeholder="Level" value={membership.level || ""} onChange={(e) => updateMembership(index, "level", e.target.value)} />
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setProfile({
                            ...profile,
                            professionalMemberships: professionalMemberships.filter((_: any, i: number) => i !== index),
                          })
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        professionalMemberships: [...professionalMemberships, { body: "", level: "" }],
                      })
                    }
                  >
                    Add membership
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="font-medium">Current residential details</div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input placeholder="Estate" value={residentialDetails.estate || ""} onChange={(e) => updateResidentialDetails("estate", e.target.value)} />
                    <Input placeholder="Road" value={residentialDetails.road || ""} onChange={(e) => updateResidentialDetails("road", e.target.value)} />
                    <Input placeholder="Street" value={residentialDetails.street || ""} onChange={(e) => updateResidentialDetails("street", e.target.value)} />
                    <Input placeholder="House No." value={residentialDetails.houseNo || ""} onChange={(e) => updateResidentialDetails("houseNo", e.target.value)} />
                    <Input placeholder="Landlord name" value={residentialDetails.landlordName || ""} onChange={(e) => updateResidentialDetails("landlordName", e.target.value)} />
                    <Input placeholder="Landlord phone" value={residentialDetails.landlordPhone || ""} onChange={(e) => updateResidentialDetails("landlordPhone", e.target.value)} />
                    <Input placeholder="Nearest landmark" value={residentialDetails.nearestLandmark || ""} onChange={(e) => updateResidentialDetails("nearestLandmark", e.target.value)} />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="font-medium">Other personal disclosures</div>
                  {[
                    { key: "criminalCharge", label: "Ever charged in court for a criminal offence?" },
                    { key: "conviction", label: "Ever convicted of a criminal offence?" },
                    { key: "specialHealth", label: "Special health condition requiring specialized working conditions?" },
                    { key: "otherBusiness", label: "Engaged in other personal businesses or part-time work?" },
                  ].map((item) => (
                    <div key={item.key} className="rounded-xl border p-3">
                      <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
                        <Label>{item.label}</Label>
                        <Select
                          value={disclosures[item.key] || ""}
                          onValueChange={(value) => updateDisclosure(item.key, value)}
                        >
                          <SelectTrigger><SelectValue placeholder="Yes/No" /></SelectTrigger>
                          <SelectContent><SelectItem value="Yes">Yes</SelectItem><SelectItem value="No">No</SelectItem></SelectContent>
                        </Select>
                      </div>
                      {disclosures[item.key] === "Yes" && (
                        <Textarea
                          className="mt-2"
                          rows={2}
                          placeholder="Provide details"
                          value={disclosures[`${item.key}Details`] || ""}
                          onChange={(e) => updateDisclosure(`${item.key}Details`, e.target.value)}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-primary/20 bg-primary/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5" />
                  Submit personal details to HR
                </CardTitle>
                <CardDescription>
                  Send your current personal information and documents to HR for review.
                  You can submit with pending documents and update them later.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant={missingRequiredDocumentCount ? "outline" : "default"}>
                    {missingRequiredDocumentCount
                      ? `${missingRequiredDocumentCount} document(s) pending`
                      : "All personal documents uploaded"}
                  </Badge>
                  {isSubmitted && <Badge variant="secondary">Submitted to HR</Badge>}
                  {isApproved && <Badge>Onboarding finalized</Badge>}
                </div>
                {missingRequiredDocumentCount > 0 && (
                  <p className="text-xs text-amber-700">
                    You can still submit. HR will see the pending documents and you can
                    update them afterward.
                  </p>
                )}
                <Button
                  type="button"
                  onClick={handleSubmitDocuments}
                  disabled={
                    submittingDocuments ||
                    !isChecklistSelfView ||
                    !onboardingCase?.id ||
                    isApproved
                  }
                >
                  {submittingDocuments
                    ? "Submitting..."
                    : isSubmitted
                      ? "Resubmit updated details to HR"
                      : "Submit personal details to HR"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="career" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5" />
                  Employment Information
                </CardTitle>
                <CardDescription>Your role and position details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="position">Position</Label>
                  <Input
                    id="position"
                    value={profile?.role?.name || profile?.positionTitle || ""}
                    disabled
                  />
                  <p className="text-sm text-muted-foreground">
                    Position, billing rate, and billable threshold are managed from the billing role.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Billing rate</Label>
                  <Input
                    value={
                      profile?.role?.billingRate !== undefined
                        ? `KES ${Number(profile.role.billingRate).toLocaleString()} / hour`
                        : "Not set"
                    }
                    disabled
                  />
                  <p className="text-sm text-muted-foreground">
                    Rate is used for billing and timesheets. Position is a display title.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="hireDate" className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Hire Date
                  </Label>
                  <Input
                    id="hireDate"
                    type="date"
                    value={
                      profile?.hireDate 
                        ? new Date(profile.hireDate).toISOString().split('T')[0] 
                        : ""
                    }
                    onChange={(e) => setProfile({ ...profile, hireDate: e.target.value })}
                    disabled={!isHRAdmin}
                  />
                  {isHRAdmin && !profile?.hireDate && (
                    <p className="text-sm text-muted-foreground">Set the employee's hire date</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Department</Label>
                  {isHRAdmin ? (
                    <Select
                      value={profile?.departmentId ? String(profile.departmentId) : "none"}
                      onValueChange={(value) => 
                        setProfile({ 
                          ...profile, 
                          departmentId: value === "none" ? null : Number(value) 
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Department</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={String(dept.id)}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input 
                      value={profile?.department?.name || "N/A"} 
                      disabled 
                    />
                  )}
                  {isHRAdmin && !profile?.departmentId && (
                    <p className="text-sm text-muted-foreground">Assign employee to a department</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Manager/Supervisor</Label>
                  {isHRAdmin ? (
                    <Select
                      value={profile?.managerId ? String(profile.managerId) : "none"}
                      onValueChange={(value) => 
                        setProfile({ 
                          ...profile, 
                          managerId: value === "none" ? null : Number(value) 
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select manager" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Manager</SelectItem>
                        {managers.map((mgr) => (
                          <SelectItem key={mgr.id} value={String(mgr.id)}>
                            {mgr.firstName} {mgr.lastName} {mgr.positionTitle ? `(${mgr.positionTitle})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input 
                      value="View only - contact HR to change" 
                      disabled 
                    />
                  )}
                  {isHRAdmin && !profile?.managerId && (
                    <p className="text-sm text-muted-foreground">Assign a manager to this employee</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="performance" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  Performance History
                </CardTitle>
                <CardDescription>View your performance history and achievements</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Your performance history and scorecard records will appear here.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="onboarding" className="space-y-4">
            {checklistLoading ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted-foreground">
                  Loading onboarding...
                </CardContent>
              </Card>
            ) : !checklist ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted-foreground">
                  No onboarding checklist has been assigned yet.
                </CardContent>
              </Card>
            ) : (
              <>
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <ClipboardCheck className="h-5 w-5" />
                          Onboarding
                        </CardTitle>
                        <CardDescription>
                          Complete your documents first, then read and acknowledge each policy.
                        </CardDescription>
                      </div>
                      <Badge
                        variant={
                          isApproved
                            ? "default"
                            : isSubmitted
                              ? "secondary"
                              : isChangesRequested
                                ? "destructive"
                                : "outline"
                        }
                      >
                        {isApproved
                          ? "Activated"
                          : isSubmitted
                            ? "Submitted to HR"
                            : isChangesRequested
                              ? "Changes requested"
                              : "In progress"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Progress
                      value={
                        checklistItems.length > 0
                          ? (checklistItems.filter((item) => item.isCompleted).length /
                              checklistItems.length) *
                            100
                          : 0
                      }
                    />
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>Personal documents: {personalDocuments.length} uploaded</span>
                      <span>
                        Policies: {completedPolicies}/{employeeInductionItems.length}
                      </span>
                      {isSubmitted && onboardingCase?.submittedAt && (
                        <span>
                          Submitted{" "}
                          {new Date(onboardingCase.submittedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                    {isChangesRequested && onboardingCase?.reviewNote && (
                      <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                        <div className="font-medium">HR requested changes</div>
                        <p>{onboardingCase.reviewNote}</p>
                      </div>
                    )}
                    {isApproved && (
                      <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                        Your onboarding is complete. The system modules are now open.
                      </div>
                    )}
                    {isSubmitted && (
                      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
                        Waiting for HR review. HR will only revert if there is a question.
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="flex flex-wrap items-center gap-2 p-3">
                    <Button
                      type="button"
                      variant={onboardingStep === "documents" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setOnboardingStep("documents")}
                    >
                      1. Documents
                    </Button>
                    <Button
                      type="button"
                      variant={onboardingStep === "policies" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setOnboardingStep("policies")}
                      disabled={!documentsSubmitted}
                    >
                      2. Policies
                    </Button>
                    {!documentsSubmitted && (
                      <span className="text-xs text-muted-foreground">
                        Submit your documents to unlock policies.
                      </span>
                    )}
                  </CardContent>
                </Card>

                {onboardingStep === "documents" && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Step 1 - Personal Information</CardTitle>
                      <CardDescription>
                        Your CV, certificates, IDs, insurance, tax, and photo are now under
                        Personal Information.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="rounded-xl border border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground">
                        Complete your personal details and upload your documents in the
                        Personal Information tab. Once done, come back here and continue to
                        the policy acknowledgements.
                      </div>
                      {documentsSubmitted ? (
                        <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
                          Personal details submitted. You can still update them from Personal
                          Information.
                        </div>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setActiveTab("personal")}
                        >
                          Go to Personal Information
                        </Button>
                        <Button
                          onClick={handleSubmitDocuments}
                          disabled={
                            submittingDocuments || !isChecklistSelfView || documentsSubmitted
                          }
                        >
                          {submittingDocuments
                            ? "Submitting..."
                            : documentsSubmitted
                              ? "Personal details submitted"
                              : "Continue to policies"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {onboardingStep === "policies" && documentsSubmitted && (
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle>Step 2 - Policies</CardTitle>
                          <CardDescription>
                            Read each policy and confirm you have read and fully understood it
                            before moving to the next.
                          </CardDescription>
                        </div>
                        <Badge variant="outline">
                          {completedPolicies}/{employeeInductionItems.length}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {inductionComplete ? (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                          All induction policies have been acknowledged.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {policySections.map((section) => {
                            const sectionManual = section.items.find(
                              (item) => item.documentId && item.document
                            )?.document;
                            const sectionDone = section.items.filter(
                              (item) => item.isCompleted
                            ).length;

                            return (
                              <Card
                                key={section.sectionKey}
                                className="overflow-hidden border-border/70 shadow-sm"
                              >
                                <CardHeader className="bg-muted/30 pb-3">
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                      <CardTitle className="text-lg">
                                        {section.sectionLabel}
                                      </CardTitle>
                                      <CardDescription>
                                        One manual, {section.items.length} items to acknowledge.
                                      </CardDescription>
                                    </div>
                                    <Badge variant="outline">
                                      {sectionDone}/{section.items.length}
                                    </Badge>
                                  </div>
                                </CardHeader>
                                <CardContent className="space-y-3 pt-4">
                                  {sectionManual ? (
                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-3">
                                      <div className="flex items-center gap-2 text-sm">
                                        <FileText className="h-4 w-4 text-primary" />
                                        <span className="font-medium">
                                          {sectionManual.fileName || `${section.sectionLabel} manual`}
                                        </span>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                          setManualPreview({
                                            title: section.sectionLabel,
                                            documentId: sectionManual.id,
                                            filePath: sectionManual.filePath,
                                            fileName: sectionManual.fileName,
                                          })
                                        }
                                      >
                                        Open manual
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                                      HR has not uploaded this section manual yet. You can
                                      still acknowledge the items below.
                                    </div>
                                  )}

                                  <div className="space-y-2">
                                    {section.items.map((item) => (
                                      <label
                                        key={item.id}
                                        className="flex items-start gap-3 rounded-lg border border-border/70 p-3 text-sm transition hover:bg-muted/30"
                                      >
                                        <input
                                          type="checkbox"
                                          className="mt-1 h-4 w-4"
                                          checked={
                                            Boolean(item.isCompleted) ||
                                            Boolean(pendingPolicyCompletions[item.id])
                                          }
                                          disabled={
                                            Boolean(item.isCompleted) ||
                                            !isChecklistSelfView ||
                                            isSubmitted ||
                                            isApproved ||
                                            savingPolicyAcks
                                          }
                                          onChange={(event) =>
                                            setPendingPolicyCompletions((previous) => ({
                                              ...previous,
                                              [item.id]: event.target.checked,
                                            }))
                                          }
                                        />
                                        <span className="space-y-1">
                                          <span className="block font-medium">
                                            {item.itemName}
                                          </span>
                                          {item.description && (
                                            <span className="block text-xs text-muted-foreground">
                                              {item.description}
                                            </span>
                                          )}
                                        </span>
                                      </label>
                                    ))}
                                  </div>
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      )}

                      {Object.values(pendingPolicyCompletions).some(Boolean) && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
                          <p className="text-sm text-muted-foreground">
                            {
                              Object.values(pendingPolicyCompletions).filter(Boolean)
                                .length
                            }{" "}
                            acknowledgement(s) ready to save.
                          </p>
                          <Button
                            type="button"
                            onClick={handleSavePolicyAcknowledgements}
                            disabled={savingPolicyAcks}
                          >
                            {savingPolicyAcks ? "Saving..." : "Save acknowledgements"}
                          </Button>
                        </div>
                      )}

                      {hrInductionItems.length > 0 && (
                        <div className="rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">
                          <div className="font-medium text-foreground">
                            HR-led induction items
                          </div>
                          {hrInductionItems.map((item) => (
                            <div key={item.id}>
                              {item.itemName} - HR will take you through this.
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {onboardingStep === "policies" && documentsSubmitted && inductionComplete && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Step 3 - Submit assessment</CardTitle>
                      <CardDescription>
                        Submit your documents and policy acknowledgements once for HR review.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        This is to certify that I, {profile.firstName} {profile.lastName},
                        have been taken through the contents of the induction checklist above
                        and agree to abide by them.
                      </p>
                      {isApproved ? (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                          Onboarding activated.
                        </div>
                      ) : isSubmitted ? (
                        <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
                          Submitted to HR. No further action is required unless HR asks a
                          question.
                        </div>
                      ) : (
                        <Button
                          onClick={handleSubmitOnboarding}
                          disabled={
                            submittingOnboarding ||
                            !isChecklistSelfView ||
                            !inductionComplete
                          }
                        >
                          {submittingOnboarding
                            ? "Submitting..."
                            : isChangesRequested
                              ? "Resubmit full onboarding assessment"
                              : "Submit full onboarding assessment"}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      <DocumentPreviewDialog
        open={Boolean(manualPreview)}
        onOpenChange={(open) => {
          if (!open) setManualPreview(null);
        }}
        title={manualPreview?.title || "Induction manual"}
        documentId={manualPreview?.documentId}
        filePath={manualPreview?.filePath}
        fileName={manualPreview?.fileName}
      />
    </DashboardLayout>
  );
}


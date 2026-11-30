import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import { errorResponse, successResponse } from "../utils/response";
import {
  OnboardingPoliciesService,
  UpdateOnboardingPolicySectionInput,
} from "../services/onboardingPolicies.service";

const authFromReq = (req: AuthRequest) => ({
  userId: req.user!.userId,
  profileId: req.user!.profileId!,
  roles: req.userRoles ?? [],
});

export class OnboardingPoliciesController {
  static async list(req: AuthRequest, res: Response) {
    try {
      const sections = await OnboardingPoliciesService.list(authFromReq(req));
      res.json(successResponse({ sections }, "Onboarding policy sections retrieved"));
    } catch (e: any) {
      console.error("OnboardingPoliciesController.list error:", e);
      res
        .status(e.statusCode ?? 500)
        .json(errorResponse(e.message ?? "Failed to retrieve onboarding policy sections", e.statusCode ?? 500));
    }
  }

  static async getBySectionKey(req: AuthRequest, res: Response) {
    try {
      const section = await OnboardingPoliciesService.getBySectionKey(
        String(req.params.sectionKey),
        authFromReq(req)
      );
      res.json(successResponse(section, "Onboarding policy section retrieved"));
    } catch (e: any) {
      console.error("OnboardingPoliciesController.getBySectionKey error:", e);
      res
        .status(e.statusCode ?? 500)
        .json(errorResponse(e.message ?? "Failed to retrieve onboarding policy section", e.statusCode ?? 500));
    }
  }

  static async updateSection(req: AuthRequest, res: Response) {
    try {
      const payload: UpdateOnboardingPolicySectionInput = req.body ?? {};
      const updated = await OnboardingPoliciesService.updateSection(
        String(req.params.sectionKey),
        payload,
        authFromReq(req)
      );
      res.json(successResponse(updated, "Onboarding policy section updated"));
    } catch (e: any) {
      console.error("OnboardingPoliciesController.updateSection error:", e);
      res
        .status(e.statusCode ?? 400)
        .json(errorResponse(e.message ?? "Failed to update onboarding policy section", e.statusCode ?? 400));
    }
  }

  static async attachDocument(req: AuthRequest, res: Response) {
    try {
      const documentId = Number(req.body.documentId);
      if (!Number.isFinite(documentId)) {
        return res.status(400).json(errorResponse("documentId is required", 400));
      }
      const updated = await OnboardingPoliciesService.attachSectionDocument(
        String(req.params.sectionKey),
        documentId,
        authFromReq(req)
      );
      res.json(successResponse(updated, "Section manual attached"));
    } catch (e: any) {
      console.error("OnboardingPoliciesController.attachDocument error:", e);
      res
        .status(e.statusCode ?? 400)
        .json(errorResponse(e.message ?? "Failed to attach section manual", e.statusCode ?? 400));
    }
  }
}

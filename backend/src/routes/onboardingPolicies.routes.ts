import { Router } from "express";
import { authenticated, withRoles } from "../utils/middleware";
import { validateRequest, handleValidationErrors } from "../middleware/validate";
import { OnboardingPoliciesController } from "../controllers/onboardingPolicies.controller";
import {
  listOnboardingPoliciesLibraryValidators,
  getOnboardingPolicySectionValidators,
  updateOnboardingPolicySectionValidators,
  attachOnboardingSectionDocumentValidators,
} from "../validators/onboardingPolicies.validators";

const router = Router();

router.get(
  "/",
  authenticated(),
  validateRequest(listOnboardingPoliciesLibraryValidators),
  handleValidationErrors,
  OnboardingPoliciesController.list
);

router.get(
  "/sections/:sectionKey",
  authenticated(),
  validateRequest(getOnboardingPolicySectionValidators),
  handleValidationErrors,
  OnboardingPoliciesController.getBySectionKey
);

router.patch(
  "/sections/:sectionKey",
  withRoles("hr", "super_admin"),
  validateRequest(updateOnboardingPolicySectionValidators),
  handleValidationErrors,
  OnboardingPoliciesController.updateSection
);

router.patch(
  "/sections/:sectionKey/document",
  withRoles("hr", "super_admin"),
  validateRequest(attachOnboardingSectionDocumentValidators),
  handleValidationErrors,
  OnboardingPoliciesController.attachDocument
);

export default router;

import { body, param } from "express-validator";

export const listOnboardingPoliciesLibraryValidators = [];

export const getOnboardingPolicySectionValidators = [
  param("sectionKey").isString().trim().isLength({ min: 1, max: 80 }),
];

export const updateOnboardingPolicySectionValidators = [
  param("sectionKey").isString().trim().isLength({ min: 1, max: 80 }),
  body("sectionLabel").optional().isString().trim().isLength({ min: 1, max: 120 }),
  body("summary").optional({ nullable: true }).isString(),
  body("orderIndex").optional().isInt({ min: 0 }),
  body("items").optional().isArray({ min: 1 }),
  body("items.*").isString().trim().isLength({ min: 1, max: 250 }),
];

export const attachOnboardingSectionDocumentValidators = [
  param("sectionKey").isString().trim().isLength({ min: 1, max: 80 }),
  body("documentId").isInt({ min: 1 }),
];

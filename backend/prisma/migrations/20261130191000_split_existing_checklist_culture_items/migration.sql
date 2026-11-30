UPDATE "induction_checklist_items"
SET
  "section_key" = 'firm_culture',
  "section_label" = 'Firm’s culture',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "section_key" = 'firm_orientation'
  AND "item_name" IN (
    'Firm’s culture',
    'Culture manual',
    'Time management',
    'Dress code',
    'Email & Phone etiquette',
    'Brand book and brand guidelines',
    'Laptop policy'
  );

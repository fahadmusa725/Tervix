export const LEAD_SOURCES = [
  "Facebook",
  "Zameen",
  "OLX",
  "WhatsApp",
  "Referral",
  "Walk-in",
  "Other",
] as const;

export const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Site Visit",
  "Negotiation",
  "Closed Won",
  "Closed Lost",
] as const;

export const LEAD_PROPERTY_TYPES = [
  "house",
  "plot",
  "flat",
  "commercial",
  "other",
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadPropertyType = (typeof LEAD_PROPERTY_TYPES)[number];

export const PROPERTY_TYPES = ["house", "plot", "flat", "commercial"] as const;
export const PROPERTY_SIZE_UNITS = ["marla", "kanal", "sq ft"] as const;
export const PROPERTY_STATUSES = ["Available", "Reserved", "Sold"] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];
export type PropertySizeUnit = (typeof PROPERTY_SIZE_UNITS)[number];
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

import {
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
} from "obscenity";

const matcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
});

export const MAX_ALIAS_LENGTH = 16;

export function validateAlias(rawName: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = rawName.trim().replace(/\s+/g, " ");

  if (!cleaned) {
    return { valid: false, cleaned, error: "Please enter an alias." };
  }

  if (cleaned.length > MAX_ALIAS_LENGTH) {
    return {
      valid: false,
      cleaned,
      error: `Alias must be ${MAX_ALIAS_LENGTH} characters or fewer.`,
    };
  }

  if (/^\d+$/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: "Alias cannot be numbers only.",
    };
  }

  if (matcher.hasMatch(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: "Please keep your alias clean—profanity is not allowed.",
    };
  }

  return { valid: true, cleaned };
}
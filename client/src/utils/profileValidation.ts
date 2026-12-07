export const PROFILE_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 80,
  BIO_MAX: 500,
  LOCATION_MAX: 100,
  AVAILABILITY_MIN: 3,
  AVAILABILITY_MAX: 120,
} as const;

export interface ProfileDetailsInput {
  name: string;
  bio: string;
  location: string;
  availability: string;
}

export interface ProfileFieldErrors {
  name?: string;
  bio?: string;
  location?: string;
  availability?: string;
}

export interface ProfileValidationResult {
  valid: boolean;
  errors: ProfileFieldErrors;
  sanitized: ProfileDetailsInput;
}

/** Validate profile edit fields and return trimmed values plus accessible field errors. */
export function validateProfileDetails(input: ProfileDetailsInput): ProfileValidationResult {
  const sanitized: ProfileDetailsInput = {
    name: String(input.name ?? '').trim(),
    bio: String(input.bio ?? '').trim(),
    location: String(input.location ?? '').trim(),
    availability: String(input.availability ?? '').trim(),
  };

  const errors: ProfileFieldErrors = {};

  if (!sanitized.name) {
    errors.name = 'Full name is required.';
  } else if (sanitized.name.length < PROFILE_LIMITS.NAME_MIN) {
    errors.name = `Full name must be at least ${PROFILE_LIMITS.NAME_MIN} characters.`;
  } else if (sanitized.name.length > PROFILE_LIMITS.NAME_MAX) {
    errors.name = `Full name must be ${PROFILE_LIMITS.NAME_MAX} characters or fewer.`;
  }

  if (sanitized.location.length > PROFILE_LIMITS.LOCATION_MAX) {
    errors.location = `Location must be ${PROFILE_LIMITS.LOCATION_MAX} characters or fewer.`;
  }

  if (!sanitized.availability) {
    errors.availability = 'Availability schedule is required.';
  } else if (sanitized.availability.length < PROFILE_LIMITS.AVAILABILITY_MIN) {
    errors.availability = `Availability must be at least ${PROFILE_LIMITS.AVAILABILITY_MIN} characters.`;
  } else if (sanitized.availability.length > PROFILE_LIMITS.AVAILABILITY_MAX) {
    errors.availability = `Availability must be ${PROFILE_LIMITS.AVAILABILITY_MAX} characters or fewer.`;
  }

  if (sanitized.bio.length > PROFILE_LIMITS.BIO_MAX) {
    errors.bio = `Bio must be ${PROFILE_LIMITS.BIO_MAX} characters or fewer.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}

/** Extract server validation message safely from API/Axios errors. */
export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const anyErr = err as { response?: { data?: { message?: unknown } }; message?: unknown };
    if (typeof anyErr.response?.data?.message === 'string' && anyErr.response.data.message.trim()) {
      return anyErr.response.data.message.trim();
    }
    if (typeof anyErr.message === 'string' && anyErr.message.trim()) {
      return anyErr.message.trim();
    }
  }
  return fallback;
}

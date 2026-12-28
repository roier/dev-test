const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Strip sensitive fields (password) from a user record before sending in API responses.
 * @param {object} user
 * @returns {object|null}
 */
export function sanitizeUser(user) {
  if (!user || typeof user !== 'object') {
    return null;
  }

  const { password: _password, ...safeUser } = user;

  if (safeUser.name && typeof safeUser.name === 'object') {
    safeUser.name = { ...safeUser.name };
  }

  return safeUser;
}

/**
 * Validate and whitelist profile update payloads.
 * Unknown or protected fields (_id, guid, balance, isActive, password) are silently stripped.
 * @param {unknown} body
 * @returns {{ updates: object, errors: string[] }}
 */
export function validateProfileUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { updates: {}, errors: ['Request body must be a JSON object'] };
  }

  const updates = {};
  const errors = [];

  if ('name' in body && body.name !== undefined) {
    if (!body.name || typeof body.name !== 'object' || Array.isArray(body.name)) {
      errors.push('name must be an object with first and/or last properties');
    } else {
      const nameUpdate = {};

      if ('first' in body.name && body.name.first !== undefined) {
        if (typeof body.name.first !== 'string' || body.name.first.trim().length === 0) {
          errors.push('name.first must be a non-empty string');
        } else {
          nameUpdate.first = body.name.first.trim();
        }
      }

      if ('last' in body.name && body.name.last !== undefined) {
        if (typeof body.name.last !== 'string' || body.name.last.trim().length === 0) {
          errors.push('name.last must be a non-empty string');
        } else {
          nameUpdate.last = body.name.last.trim();
        }
      }

      if (Object.keys(nameUpdate).length > 0) {
        updates.name = nameUpdate;
      }
    }
  }

  if ('age' in body && body.age !== undefined) {
    if (
      typeof body.age !== 'number' ||
      !Number.isFinite(body.age) ||
      body.age < 18 ||
      body.age > 100
    ) {
      errors.push('age must be a number between 18 and 100');
    } else {
      updates.age = Math.trunc(body.age);
    }
  }

  if ('eyeColor' in body && body.eyeColor !== undefined) {
    if (typeof body.eyeColor !== 'string' || body.eyeColor.trim().length === 0) {
      errors.push('eyeColor must be a non-empty string');
    } else {
      updates.eyeColor = body.eyeColor.trim();
    }
  }

  if ('company' in body && body.company !== undefined) {
    if (typeof body.company !== 'string') {
      errors.push('company must be a string');
    } else {
      updates.company = body.company.trim();
    }
  }

  if ('email' in body && body.email !== undefined) {
    if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim())) {
      errors.push('email must be a valid email address');
    } else {
      updates.email = body.email.trim();
    }
  }

  if ('phone' in body && body.phone !== undefined) {
    if (typeof body.phone !== 'string') {
      errors.push('phone must be a string');
    } else {
      const trimmedPhone = body.phone.trim();
      const digits = trimmedPhone.replace(/\D/g, '');
      if (
        trimmedPhone.length > 0 &&
        (!/^[+\d\s().-]+$/.test(trimmedPhone) || digits.length < 7 || digits.length > 15)
      ) {
        errors.push('phone must be a valid phone number (7-15 digits)');
      } else {
        updates.phone = trimmedPhone;
      }
    }
  }

  if ('address' in body && body.address !== undefined) {
    if (typeof body.address !== 'string') {
      errors.push('address must be a string');
    } else {
      updates.address = body.address.trim();
    }
  }

  if ('picture' in body && body.picture !== undefined) {
    if (typeof body.picture !== 'string') {
      errors.push('picture must be a valid https URL');
    } else {
      const trimmed = body.picture.trim();
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:') {
          errors.push('picture must be an https URL');
        } else {
          updates.picture = trimmed;
        }
      } catch {
        errors.push('picture must be a valid https URL');
      }
    }
  }

  return { updates, errors };
}

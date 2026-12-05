export interface ValidationResult {
  valid: boolean
  error?: string
}

export function validatePlayerName(name: string): ValidationResult {
  const trimmed = name.trim()
  if (!trimmed) {
    return { valid: false, error: 'Player name is required.' }
  }
  if (trimmed.length < 2) {
    return { valid: false, error: 'Player name must be at least 2 characters.' }
  }
  if (trimmed.length > 60) {
    return { valid: false, error: 'Player name must be 60 characters or fewer.' }
  }
  return { valid: true }
}

export function validateSessionName(name: string): ValidationResult {
  const trimmed = name.trim()
  if (!trimmed) {
    return { valid: false, error: 'Session name is required.' }
  }
  if (trimmed.length < 2) {
    return { valid: false, error: 'Session name must be at least 2 characters.' }
  }
  if (trimmed.length > 80) {
    return { valid: false, error: 'Session name must be 80 characters or fewer.' }
  }
  return { valid: true }
}

export function validateCourtCount(count: number): ValidationResult {
  if (!Number.isInteger(count) || count < 1 || count > 24) {
    return { valid: false, error: 'Number of courts must be a whole number between 1 and 24.' }
  }
  return { valid: true }
}

export function validateEmail(email: string): ValidationResult {
  const trimmed = email.trim()
  if (!trimmed) {
    return { valid: false, error: 'Email is required.' }
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(trimmed)) {
    return { valid: false, error: 'Enter a valid email address.' }
  }
  return { valid: true }
}

export function validatePassword(password: string): ValidationResult {
  if (!password) {
    return { valid: false, error: 'Password is required.' }
  }
  if (password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters.' }
  }
  return { valid: true }
}

export function validateUsername(username: string): ValidationResult {
  const trimmed = username.trim()
  if (!trimmed) {
    return { valid: false, error: 'Display name is required.' }
  }
  if (trimmed.length < 2) {
    return { valid: false, error: 'Display name must be at least 2 characters.' }
  }
  if (trimmed.length > 40) {
    return { valid: false, error: 'Display name must be 40 characters or fewer.' }
  }
  return { valid: true }
}

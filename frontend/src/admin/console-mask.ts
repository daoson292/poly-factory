/**
 * PolyFactory Admin Console - Credential Masking Utility
 * Masks sensitive tokens, passwords, and API credentials from being exposed in admin logs.
 */
export function maskSensitiveCredentials(message: string): string {
  return message
    .replace(/Bearer\s+[a-zA-Z0-9_\-\.]+/gi, 'Bearer ****')
    .replace(/ghp_[a-zA-Z0-9]+/g, 'ghp_****')
    .replace(/secret_[a-zA-Z0-9]+/gi, 'secret_****')
    .replace(/sk-[a-zA-Z0-9]+/g, 'sk-****')
    .replace(/(password|passwd|pwd)=([^\s&]+)/gi, '$1=****')
    .replace(/(token|apiKey|auth_key)=([^\s&]+)/gi, '$1=****')
    .replace(/eyJ[a-zA-Z0-9_\-]{10,}\.[a-zA-Z0-9_\-]{10,}\.[a-zA-Z0-9_\-]*/g, '[JWT_MASKED]');
}

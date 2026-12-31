/**
 * Patterns for topics in the HIPAA Security Rule changes that HHS proposed in
 * January 2025 (90 FR 898). The proposal is not final. Each hipaaReference cites
 * the closest part of the rule in force today, and each description says what
 * that rule asks for.
 */


export interface HIPAA2026Pattern {
  id: string;
  name: string;
  description: string;
  severity: 'critical' | 'high';
  hipaaReference: string;
  patterns: RegExp[];
  negativePatterns?: RegExp[]; // Patterns that indicate compliance
  autoFix?: string;
  confidence: 'high' | 'medium' | 'low';
  category: string;
}

/**
 * HIPAA-MFA-001: Multi-Factor Authentication Enforcement
 */
export const MFA_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-MFA-001',
  name: 'Missing Multi-Factor Authentication for PHI Access',
  description: 'A login that reaches PHI without a second factor. HIPAA\'s current rule does not name MFA; the rule proposed in January 2025 would require it.',
  severity: 'critical',
  hipaaReference: '45 CFR §164.312(d) - Person or Entity Authentication, §164.312(a)(2)(i) - Unique User Identification',
  patterns: [
    // Login/sign-in/authentication flows that also access PHI. Deliberately avoid
    // the generic token "auth": provider namespaces such as supabase.auth.signUp
    // and metadata keys such as "authors" are not evidence of a PHI login flow.
    /(?:\blogin\b|\bauthenticate(?:User)?\b|\bsign(?:-|_)?in\b).*?(?:patient|phi|medical|health)(?!.*?(?:mfa|multi.?factor|2fa|totp|authenticator))/i,
    // Auth configs without MFA
    /(?:passport|auth0|okta|cognito)\.(?:use|configure).*?(?!.*?(?:mfa|multiFactor|requireMFA))/i,
    // Admin endpoints without MFA
    /\/admin.*?(?:patient|medical|phi)(?!.*?(?:mfa|2fa))/i,
    // Session creation without MFA
    /createSession.*?(?:user|admin)(?!.*?mfaVerified)/i,
    // JWT without MFA claim
    /jwt\.sign\(.*?(?:patient|phi)(?!.*?mfaVerified)/i,
  ],
  negativePatterns: [
    /requireMFA:\s*true/i,
    /mfaVerified/i,
    /authenticator\.verify/i,
    /totp\.validate/i,
  ],
  autoFix: 'Add MFA enforcement: requireMFA: true, verify TOTP/authenticator before granting access',
  confidence: 'high',
  category: 'access-control',
};

/**
 * HIPAA-ENC-REST-001: Encryption at Rest
 */
export const ENCRYPTION_AT_REST_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-ENC-REST-001',
  name: 'ePHI Stored Without Encryption at Rest',
  description: 'ePHI stored without encryption. Encryption at rest is addressable in HIPAA\'s current rule, which names no algorithm. AES-256 is a strong choice.',
  severity: 'critical',
  hipaaReference: '45 CFR §164.312(a)(2)(iv) - Encryption and Decryption (Addressable)',
  patterns: [
    /(?:mongoose|sequelize|typeorm|prisma)\.(?:connect|createConnection).*?(?!.*?(?:encrypt|ssl|tls))/i,
    /(?:fs\.writeFile|writeFileSync|s3\.putObject).*?(?:patient|phi|medical)(?!.*?(?:encrypt|cipher))/i,
    /localStorage\.setItem.*?(?:patient|ssn|mrn|phi)/i,
    /(?:res\.cookie|setCookie).*?(?:patient|phi|medical)(?!.*?(?:encrypt|secure|httpOnly))/i,
    /MongoClient\.connect.*?(?!.*?(?:ssl|tls|encryption))/i,
    /(?:pg|postgres)\.(?:connect|Pool).*?(?!.*?ssl)/i,
  ],
  negativePatterns: [
    /encrypt:\s*true/i,
    /ssl:\s*true/i,
    /cipher\./i,
    /aes-256/i,
  ],
  autoFix: 'Enable encryption at rest: Set encrypt: true in DB config, use crypto.cipher for file storage',
  confidence: 'high',
  category: 'encryption',
};

/** HIPAA-SESSION-001: Automatic Session Timeout */
export const SESSION_TIMEOUT_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-SESSION-001',
  name: 'Missing Automatic Session Timeout',
  description: 'A session with no time limit, or one above about 15 minutes. HIPAA asks for automatic logoff and gives no number. The 15 minutes are vlayer\'s limit.',
  severity: 'high',
  hipaaReference: '45 CFR §164.312(a)(2)(iii) - Automatic Logoff (Addressable)',
  patterns: [
    // Match actual authentication/session configuration, not arbitrary uses of
    // the word "session" (e.g. Stripe Checkout Session or provider SDK objects).
    /(?:express-session|\bsession\b)\.(?:configure|use)(?!.*?(?:maxAge|expires|timeout))/i,
    /app\.use\s*\(\s*session\s*\(/i,
    /maxAge:\s*(?:9[0-9]{5}[0-9]+|[1-9][0-9]{6,})/i,
    /jwt\.sign\([^)]*(?!.*?expiresIn)/i,
    /cookie-session.*?(?!.*?maxAge)/i,
  ],
  negativePatterns: [
    /maxAge:\s*[1-9][0-9]{0,5}\b/i,
    /expiresIn:\s*['"](?:1[0-5]m|[1-9]m)['"]/i,
    /idleTimeout/i,
  ],
  autoFix: 'Set session timeout: maxAge: 900000 (15 min), implement idle timeout detector',
  confidence: 'high',
  category: 'access-control',
};

/** HIPAA-REVOKE-001: Immediate Access Revocation */
export const ACCESS_REVOCATION_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-REVOKE-001',
  name: 'Missing Immediate Access Revocation',
  description: 'A user is turned off, but their sessions and tokens may still work. HIPAA\'s current rule asks for a procedure to end access and sets no deadline.',
  severity: 'critical',
  hipaaReference: '45 CFR §164.308(a)(3)(ii)(C) - Termination Procedures (Addressable)',
  patterns: [
    /(?:deactivate|disable|remove)User(?!.*?(?:revoke|invalidate|blacklist).*?(?:token|session))/i,
    /(?:deleteUser|removeUser).*?(?!.*?(?:logout|invalidate|clearSessions))/i,
    /(?:deactivat|terminat|disabl)e?(?:User|Account|Member|Employee)|(?:user|account|member|employee)(?:Deactivation|Termination)|(?:user|account|member)\.(?:deactivate|terminate|disable)\b/i,
    /(?:updateRole|changePermissions)(?!.*?(?:logout|reauth|invalidate))/i,
  ],
  negativePatterns: [
    /revokeAllTokens/i,
    /invalidateAllSessions/i,
    /tokenBlacklist\.add/i,
    /clearUserSessions/i,
  ],
  autoFix: 'Add token revocation: Call revokeAllTokens() and invalidateAllSessions() on user deactivation',
  confidence: 'medium',
  category: 'access-control',
};

/** HIPAA-BREACH-001: Security events nobody is told about */
export const BREACH_NOTIFICATION_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-BREACH-001',
  name: 'Missing Breach Notification Mechanism',
  description: 'A security event is handled without alerting anyone. HIPAA asks you to respond to security incidents and document them.',
  severity: 'critical',
  hipaaReference: '45 CFR §164.308(a)(6)(ii) - Response and Reporting (Required)',
  patterns: [
    // Security errors without breach handler
    /catch\s*\(.*?error.*?\).*?(?:security|unauthorized|breach)(?!.*?(?:notifyBreach|incidentResponse|alertSecurity))/i,
    // Repeated/aggregated failed-login signals without monitoring. A single
    // "invalid credentials" response is an authentication outcome, not a breach.
    /(?:failed|invalid).*?(?:login|auth).*?(?:attempts?|count|threshold|rate|repeated|multiple)(?!.*?(?:monitor|alert|notify))/i,
    // Data access anomaly without alert
    /(?:unusual|suspicious).*?access(?!.*?(?:alert|notify|incident))/i,
  ],
  negativePatterns: [
    /breachNotification\./i,
    /incidentResponse\.trigger/i,
    /securityAlert\.send/i,
    /notifyBreach/i,
  ],
  autoFix: 'Alert the people who handle incidents when this happens, and follow your incident response plan',
  confidence: 'medium',
  category: 'audit-logging',
};

/** HIPAA-SEGMENT-001: Network Segmentation */
export const NETWORK_SEGMENTATION_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-SEGMENT-001',
  name: 'Missing Network Segmentation for PHI',
  description: 'A service with PHI looks open to other networks or websites. HIPAA\'s current rule does not name network segmentation; the rule proposed in January 2025 would ask for it.',
  severity: 'critical',
  hipaaReference: '45 CFR §164.312(e)(1) - Transmission Security',
  patterns: [
    /cors\(\{?\s*origin:\s*['"]?\*['"]?.*?(?:patient|phi|medical)/i,
    /\/api.*?(?:patient|phi|medical)(?!.*?(?:firewall|vpc|subnet|private))/i,
    /(?:express|fastify|koa)\.listen.*?(?:patient|phi)(?!.*?(?:localhost|127\.0\.0\.1|private))/i,
    /(?:database|(?<!local)(?<!session)storage).*?(?:patient|phi)(?!.*?(?:vpc|subnet|securityGroup))/i,
  ],
  negativePatterns: [
    /origin:\s*\[.*?\]/i,
    /private.*?subnet/i,
    /securityGroup/i,
    /firewall.*?rules/i,
    /\bfetch\s*\(/i,
    /\baxios\b/i,
  ],
  autoFix: 'Implement network segmentation: Use VPC/subnet isolation, restrict CORS to whitelisted origins',
  confidence: 'high',
  category: 'access-control',
};

/** HIPAA-ASSET-001: Technology Asset Inventory */
export const ASSET_INVENTORY_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-ASSET-001',
  name: 'Generate ePHI Technology Asset Inventory',
  description: 'A first list of the databases, storage and outside services vlayer recognizes in the code. It is not a full inventory.',
  severity: 'high',
  hipaaReference: '45 CFR §164.308(a)(1)(ii)(A) - Risk Analysis (Required)',
  patterns: [
    /(?:mongoose|sequelize|prisma|typeorm|knex)\.(?:connect|model)/i,
    /(?:s3|azure\.storage|gcs)\./i,
    /(?:stripe|twilio|sendgrid|mailgun)\.(?:api|client)/i,
    /(?:axios|fetch|got|request)\./i,
  ],
  autoFix: 'Asset inventory will be generated automatically in scan report',
  confidence: 'high',
  category: 'data-retention',
};

/** HIPAA-FLOW-001: ePHI Flow Mapping */
export const PHI_FLOW_MAPPING_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-FLOW-001',
  name: 'Generate ePHI Flow Map',
  description: 'A first map of the lines where patient data comes in, is processed, is stored and goes out. It is not a full map.',
  severity: 'high',
  hipaaReference: '45 CFR §164.308(a)(1)(ii)(A) - Risk Analysis (Required)',
  patterns: [
    /(?:req\.body|req\.params|req\.query).*?(?:patient|phi|medical)/i,
    /(?:process|transform|validate).*?(?:patient|phi)/i,
    /(?:save|insert|update).*?(?:patient|phi)/i,
    /(?:res\.(?:send|json)|return).*?(?:patient|phi)/i,
  ],
  autoFix: 'PHI flow map will be generated automatically in scan report',
  confidence: 'high',
  category: 'data-retention',
};

/** HIPAA-PENTEST-001: Vulnerability Scanning Configuration */
export const VULNERABILITY_SCANNING_PATTERNS: HIPAA2026Pattern = {
  id: 'HIPAA-PENTEST-001',
  name: 'Missing Vulnerability Scanning Configuration',
  description: 'No vulnerability scanning tool, such as Dependabot, Snyk or Trivy, was found in the project. HIPAA\'s current rule asks for a periodic evaluation and names no tool.',
  severity: 'high',
  hipaaReference: '45 CFR §164.308(a)(8) - Evaluation',
  patterns: [
    /package\.json(?!.*?(?:snyk|audit|vulnerability))/i,
  ],
  negativePatterns: [
    /dependabot\.yml/i,
    /snyk\.yml/i,
    /trivy/i,
    /npm audit/i,
    /security.*?scan/i,
  ],
  autoFix: 'Add vulnerability scanning: Enable Dependabot, add Snyk/Trivy to CI/CD pipeline',
  confidence: 'medium',
  category: 'audit-logging',
};

export const ALL_HIPAA_2026_PATTERNS: HIPAA2026Pattern[] = [
  MFA_PATTERNS,
  ENCRYPTION_AT_REST_PATTERNS,
  SESSION_TIMEOUT_PATTERNS,
  ACCESS_REVOCATION_PATTERNS,
  BREACH_NOTIFICATION_PATTERNS,
  NETWORK_SEGMENTATION_PATTERNS,
  ASSET_INVENTORY_PATTERNS,
  PHI_FLOW_MAPPING_PATTERNS,
  VULNERABILITY_SCANNING_PATTERNS,
];

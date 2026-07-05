/**
 * Security Audit Utilities
 * Comprehensive security monitoring and reporting
 */

export interface SecurityIssue {
  level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  category: 'NETWORK' | 'AUTHENTICATION' | 'INPUT_VALIDATION' | 'DATA_PROTECTION' | 'API_SECURITY';
  title: string;
  description: string;
  recommendation: string;
  status: 'OPEN' | 'FIXED' | 'ACCEPTED';
  timestamp: Date;
  affectedComponent?: string;
}

export interface SecurityReport {
  timestamp: Date;
  totalIssues: number;
  criticalIssues: number;
  highIssues: number;
  mediumIssues: number;
  lowIssues: number;
  issues: SecurityIssue[];
  summary: string;
}

/**
 * Security Audit Manager
 */
export class SecurityAuditManager {
  private issues: SecurityIssue[] = [];
  private static instance: SecurityAuditManager;

  private constructor() {}

  static getInstance(): SecurityAuditManager {
    if (!SecurityAuditManager.instance) {
      SecurityAuditManager.instance = new SecurityAuditManager();
    }
    return SecurityAuditManager.instance;
  }

  /**
   * Add a security issue
   */
  addIssue(issue: Omit<SecurityIssue, 'timestamp'>): void {
    this.issues.push({
      ...issue,
      timestamp: new Date()
    });
    
    // Log critical and high issues immediately
    if (issue.level === 'CRITICAL' || issue.level === 'HIGH') {
      console.error(`[SECURITY ${issue.level}] ${issue.title}: ${issue.description}`);
    }
  }

  /**
   * Mark issue as fixed
   */
  markAsFixed(title: string): void {
    const issue = this.issues.find(i => i.title === title);
    if (issue) {
      issue.status = 'FIXED';
    }
  }

  /**
   * Mark issue as accepted risk
   */
  markAsAccepted(title: string): void {
    const issue = this.issues.find(i => i.title === title);
    if (issue) {
      issue.status = 'ACCEPTED';
    }
  }

  /**
   * Generate security report
   */
  generateReport(): SecurityReport {
    const criticalIssues = this.issues.filter(i => i.level === 'CRITICAL' && i.status === 'OPEN');
    const highIssues = this.issues.filter(i => i.level === 'HIGH' && i.status === 'OPEN');
    const mediumIssues = this.issues.filter(i => i.level === 'MEDIUM' && i.status === 'OPEN');
    const lowIssues = this.issues.filter(i => i.level === 'LOW' && i.status === 'OPEN');

    const summary = this.generateSummary(criticalIssues, highIssues, mediumIssues, lowIssues);

    return {
      timestamp: new Date(),
      totalIssues: this.issues.length,
      criticalIssues: criticalIssues.length,
      highIssues: highIssues.length,
      mediumIssues: mediumIssues.length,
      lowIssues: lowIssues.length,
      issues: this.issues,
      summary
    };
  }

  /**
   * Generate summary text
   */
  private generateSummary(critical: SecurityIssue[], high: SecurityIssue[], medium: SecurityIssue[], low: SecurityIssue[]): string {
    if (critical.length > 0) {
      return `CRITICAL: ${critical.length} critical security issues require immediate attention!`;
    }
    if (high.length > 0) {
      return `HIGH: ${high.length} high-priority security issues need to be addressed soon.`;
    }
    if (medium.length > 0) {
      return `MEDIUM: ${medium.length} medium-priority security issues should be reviewed.`;
    }
    if (low.length > 0) {
      return `LOW: ${low.length} low-priority security issues identified.`;
    }
    return 'No open security issues found.';
  }

  /**
   * Clear all issues
   */
  clearIssues(): void {
    this.issues = [];
  }

  /**
   * Get issues by category
   */
  getIssuesByCategory(category: SecurityIssue['category']): SecurityIssue[] {
    return this.issues.filter(i => i.category === category);
  }

  /**
   * Get issues by level
   */
  getIssuesByLevel(level: SecurityIssue['level']): SecurityIssue[] {
    return this.issues.filter(i => i.level === level);
  }
}

/**
 * Predefined security issues for the application
 */
export const initializeSecurityAudit = (): void => {
  const auditManager = SecurityAuditManager.getInstance();

  // Network Security Issues
  auditManager.addIssue({
    level: 'HIGH',
    category: 'NETWORK',
    title: 'API Key Exposure in Frontend',
    description: 'Gemini API key was exposed in frontend code, allowing potential theft and abuse.',
    recommendation: 'Move API calls to server-side functions and use environment variables.',
    status: 'FIXED',
    affectedComponent: 'src/utils/geminiValidation.ts, src/pages/CreateEvent.tsx'
  });

  auditManager.addIssue({
    level: 'MEDIUM',
    category: 'NETWORK',
    title: 'Missing Security Headers',
    description: 'Application lacks essential security headers for protection against XSS, clickjacking, and other attacks.',
    recommendation: 'Implement comprehensive security headers in Netlify configuration.',
    status: 'FIXED',
    affectedComponent: 'netlify.toml'
  });

  auditManager.addIssue({
    level: 'MEDIUM',
    category: 'NETWORK',
    title: 'Frontend-Only Validation',
    description: 'Payment validation happens only on frontend, making it vulnerable to bypass attacks.',
    recommendation: 'Implement server-side validation as the primary security layer.',
    status: 'FIXED',
    affectedComponent: 'Payment validation components'
  });

  auditManager.addIssue({
    level: 'LOW',
    category: 'NETWORK',
    title: 'Missing HTTPS Enforcement',
    description: 'No explicit HTTPS enforcement configured.',
    recommendation: 'Add HTTPS redirects and HSTS headers.',
    status: 'FIXED',
    affectedComponent: 'netlify.toml'
  });

  // Input Validation Issues
  auditManager.addIssue({
    level: 'MEDIUM',
    category: 'INPUT_VALIDATION',
    title: 'Insufficient Input Sanitization',
    description: 'User inputs are not properly sanitized, potentially allowing XSS and injection attacks.',
    recommendation: 'Implement comprehensive input validation and sanitization.',
    status: 'FIXED',
    affectedComponent: 'All input components'
  });

  auditManager.addIssue({
    level: 'MEDIUM',
    category: 'INPUT_VALIDATION',
    title: 'File Upload Security',
    description: 'File uploads lack proper server-side validation and security checks.',
    recommendation: 'Implement server-side file validation and malware scanning.',
    status: 'OPEN',
    affectedComponent: 'File upload components'
  });

  // Authentication Issues
  auditManager.addIssue({
    level: 'LOW',
    category: 'AUTHENTICATION',
    title: 'No Rate Limiting',
    description: 'Authentication endpoints lack rate limiting, making them vulnerable to brute force attacks.',
    recommendation: 'Implement rate limiting for authentication endpoints.',
    status: 'OPEN',
    affectedComponent: 'Authentication components'
  });

  // Data Protection Issues
  auditManager.addIssue({
    level: 'MEDIUM',
    category: 'DATA_PROTECTION',
    title: 'Sensitive Data in Logs',
    description: 'Sensitive information may be logged, potentially exposing user data.',
    recommendation: 'Implement secure logging practices and data masking.',
    status: 'OPEN',
    affectedComponent: 'Logging utilities'
  });

  // API Security Issues
  auditManager.addIssue({
    level: 'MEDIUM',
    category: 'API_SECURITY',
    title: 'No Request Validation',
    description: 'API endpoints lack proper request validation and sanitization.',
    recommendation: 'Implement comprehensive API request validation.',
    status: 'OPEN',
    affectedComponent: 'API endpoints'
  });
};

/**
 * Security monitoring functions
 */
export const monitorNetworkRequests = (url: string, method: string, data?: any): void => {
  const auditManager = SecurityAuditManager.getInstance();
  
  // Check for suspicious patterns
  const suspiciousPatterns = [
    /javascript:/i,
    /data:text\/html/i,
    /<script/i,
    /on\w+\s*=/i,
  ];

  const requestString = JSON.stringify({ url, method, data });
  
  for (const pattern of suspiciousPatterns) {
    if (pattern.test(requestString)) {
      auditManager.addIssue({
        level: 'HIGH',
        category: 'NETWORK',
        title: 'Suspicious Network Request Detected',
        description: `Suspicious pattern detected in network request: ${pattern.source}`,
        recommendation: 'Investigate and block suspicious requests.',
        status: 'OPEN',
        affectedComponent: 'Network layer'
      });
    }
  }
};

export const monitorAuthenticationAttempts = (email: string, success: boolean): void => {
  const auditManager = SecurityAuditManager.getInstance();
  
  // Log failed authentication attempts
  if (!success) {
    }
};

export const monitorFileUploads = (filename: string, size: number, type: string): void => {
  const auditManager = SecurityAuditManager.getInstance();
  
  // Check for suspicious file types
  const suspiciousExtensions = ['.exe', '.bat', '.cmd', '.scr', '.pif', '.com'];
  const hasSuspiciousExtension = suspiciousExtensions.some(ext => 
    filename.toLowerCase().includes(ext)
  );
  
  if (hasSuspiciousExtension) {
    auditManager.addIssue({
      level: 'HIGH',
      category: 'INPUT_VALIDATION',
      title: 'Suspicious File Upload Attempt',
      description: `Attempted upload of potentially malicious file: ${filename}`,
      recommendation: 'Block suspicious file uploads and log for investigation.',
      status: 'OPEN',
      affectedComponent: 'File upload system'
    });
  }
};

/**
 * Export security report
 */
export const exportSecurityReport = (): string => {
  const auditManager = SecurityAuditManager.getInstance();
  const report = auditManager.generateReport();
  
  return JSON.stringify(report, null, 2);
};

/**
 * Display security status
 */
export const displaySecurityStatus = (): void => {
  const auditManager = SecurityAuditManager.getInstance();
  const report = auditManager.generateReport();
  
  console.group('🔒 Security Audit Report');
  console.groupEnd();
};

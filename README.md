# verification-layer

**An open-source HIPAA scanner for healthcare code.** 143 detection rules that catch PHI exposures, missing encryption, and access control gaps before they reach production. Technical-safeguard checks aligned to the HIPAA Security Rule.

> **Looking for vlayer?** [vlayer](https://vlayer.app) is now a crash test for AI that handles patient data. This scanner is the tool it began as, and it has [its own page](https://vlayer.app/scanner). Its command is still `vlayer`.

[![CI](https://github.com/Francosimon53/verification-layer/actions/workflows/ci.yml/badge.svg)](https://github.com/Francosimon53/verification-layer/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/verification-layer)](https://www.npmjs.com/package/verification-layer)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.19.0-brightgreen)](package.json)

---

**[Start Here in 2 Minutes](docs/start-here.md)** — Get your first scan running with zero setup.

**[AI Evaluation & Verification Portfolio](AI-EVALUATION-PORTFOLIO.md)** — LLM triage, false-positive analysis, bounded model use, adversarial testing, and deterministic safeguards.

## Quick Start

```bash
# Install globally
npm install -g verification-layer

# Or use with npx (no install needed)
npx verification-layer scan ./src

# Scan with HTML report
npx verification-layer scan ./src -f html -o report.html

# Check compliance score
npx verification-layer score ./src

# Auto-fix issues
npx verification-layer scan ./src --fix
```

---

## What it does

verification-layer is a CLI tool that scans your codebase for HIPAA compliance issues. Built for healthcare startups and developers building applications that handle Protected Health Information (PHI).

**🎯 Key Features:**
- **143 detection rules** (137 pattern-based + 6 AI-powered) across 5 HIPAA categories (PHI exposure, encryption, access control, audit logging, data retention)
- **Aligned to the 2025 HIPAA Security Rule NPRM** - see the coverage table below for what is detected, what is only flagged, and what is out of scope
- **10 training modules** with 41 questions, and a certificate with your score
- **5 HIPAA templates** - Incident response plan, annual verification letter for business associates, NPP, Security Officer designation, physical safeguards
- **Compliance scoring (0-100)** - Track your HIPAA readiness over time
- **CI/CD integration** - GitHub Actions and pre-commit hooks
- **PDF audit reports** - Executive summaries and technical findings for auditors
- **VS Code extension** - Build it from the source in this repository

---

## 🌐 Links

- **The scanner’s page**: [vlayer.app/scanner](https://vlayer.app/scanner) - What it does, on one page
- **GitHub**: [github.com/Francosimon53/verification-layer](https://github.com/Francosimon53/verification-layer) - Open source CLI
- **npm**: [npmjs.com/package/verification-layer](https://www.npmjs.com/package/verification-layer) - Install the scanner

---

## 💰 Price

Free, under the MIT license. There are no accounts and no paid plans: the ones it used to have are closed.

---

## 🛡️ HIPAA Security Rule NPRM — where the scanner helps

HHS OCR published a Notice of Proposed Rulemaking to strengthen the HIPAA
Security Rule on 6 January 2025 ([90 FR 898](https://www.federalregister.gov/documents/2025/01/06/2024-30983/hipaa-security-rule-to-strengthen-the-cybersecurity-of-electronic-protected-health-information)).
It is a proposed rule, not final, and it is organised by CFR section rather than
as a numbered checklist.

The themes below are our own informal grouping of the areas the NPRM
strengthens — they are not a list defined by the rule. For each, this is what a
static code scanner can and cannot do:

| | Meaning |
|---|---|
| **Detects** | There are rules that flag violations in source code |
| **Partial** | It flags missing configuration or generates documentation; it does not evaluate the control |
| **Out of scope** | Cannot be evaluated by reading source code — the subject is an organisation, not a codebase |

| Area | Status | Notes |
|------|--------|-------|
| Encryption Standards | **Detects** | Weak crypto, disabled TLS, HTTP URLs, missing at-rest encryption |
| Secure Configuration | **Detects** | Hardcoded secrets, debug modes, insecure defaults |
| Access Controls | **Detects** | SQL injection, XSS, CORS wildcards, missing auth, RBAC gaps |
| Audit Log Monitoring | **Detects** | PHI in logs, missing logging framework, unlogged PHI operations |
| Business Continuity | **Detects** | Backup configuration gaps, disabled recovery paths |
| Data Minimization | **Detects** | `SELECT *`, over-broad queries, minimum-necessary violations |
| Vulnerability Scanning | **Detects** | Injection and unsanitised-input patterns; `--audit` also reports dependency CVEs |
| Multi-Factor Auth | **Detects** | Missing MFA on auth flows and configs |
| Network Segmentation | **Detects** | CORS and firewall patterns around PHI services |
| Incident Response | **Detects** | Absence of automated breach-detection code |
| Asset Inventory | **Partial** | Generates an ePHI asset inventory as documentation; does not evaluate the control |
| Risk Assessments | **Partial** | Generates an asset inventory and PHI data-flow map. Both are informational: an attestation reports §164.308(a)(1)(ii)(A) Risk Analysis as `not_evaluated` |
| Patch Management | **Out of scope** | Requires a patching *process*, not one snapshot of dependencies |
| Security Training | **Out of scope** | Whether workforce members were trained leaves no artifact in a repository |
| Third-Party Risk | **Out of scope** | Whether business associate agreements are executed is a legal fact |

The scanner evaluates **technical safeguards in source code**. It does not certify
HIPAA compliance, does not make an organization compliant, and does not replace
a HIPAA audit. Administrative and physical safeguards are outside what any code
scanner can assess.

---

## 📊 Detection Categories

The scanner checks **143 rules (137 pattern-based + 6 AI-powered)** across 5 HIPAA compliance categories:

| Category | Rules | What it looks for |
|----------|-------|-------------------|
| **Access Control** | 77 | SQL injection, XSS, open CORS, hardcoded passwords and keys, logins without MFA, sessions that don't expire, queries with no role check |
| **PHI Exposure** | 29 | SSNs and MRNs in code, PHI in logs, URLs, cookies, localStorage and emails |
| **Encryption** | 20 | Weak algorithms (MD5, DES), SSL turned off, `http://` addresses, backups without encryption |
| **Data Retention** | 9 | Bulk deletes, short retention periods, missing backups, cached patient data |
| **Audit Logging** | 8 | No logging framework, patient data read, changed or deleted with no log |

The six AI rules are included in those numbers. They only run with `ai-scan`.

---

## 🎓 Training Module

Turn your developers into HIPAA-aware engineers with built-in training:

```bash
vlayer training
```

- **10 interactive modules** covering HIPAA fundamentals, technical safeguards, and best practices
- **41 quiz questions** with immediate feedback
- **A certificate with your score**, saved on your computer. It isn't signed, so it doesn't prove who took the training

**Topics covered:**
- HIPAA Privacy & Security Rules
- PHI identification and handling
- Encryption standards and implementation
- Access controls and authentication
- Audit logging and monitoring
- Incident response procedures
- Business Associate Agreements
- Data breach notification requirements
- Physical and technical safeguards
- Compliance penalties and enforcement

---

## 📄 HIPAA Templates

Five templates to fill in, exported as Markdown:

```bash
vlayer templates list
vlayer templates export irp
```

| Template | Description |
|----------|-------------|
| **Incident Response Plan (IRP)** | Step-by-step breach response procedures |
| **Verification letter for business associates** | The yearly letter a business associate gives its client, with a checklist of technical safeguards. It is not the agreement itself (BAA) |
| **Notice of Privacy Practices (NPP)** | Patient rights and PHI usage disclosure |
| **Security Officer Role** | Responsibilities and authority documentation |
| **Physical Safeguards** | Facility access controls and workstation security |

They are a starting point. Have a lawyer or your compliance officer review them before you use them.

---

## 🔧 CLI Commands

```bash
# Scanning
vlayer scan <path>                      # Basic scan
vlayer scan <path> -f html -o report.html   # HTML report
vlayer scan <path> -f markdown -o report.md # Markdown report
vlayer scan <path> --fix                     # Auto-fix issues
vlayer scan <path> -c phi-exposure encryption # Specific categories
vlayer scan <path> --include-own-artifacts   # Also scan vlayer's own reports/baseline/samples (excluded by default)

# Compliance Score
vlayer score <path>                     # Calculate compliance score (0-100)
vlayer score <path> -f json             # JSON output

# Watch Mode
vlayer watch <path>                     # Watch for changes
vlayer watch <path> -c phi-exposure     # Watch specific categories

# Audit Reports
vlayer report <path>                    # Generate a report for an auditor (HTML)
vlayer report <path> -f pdf             # Generate as PDF
vlayer report <path> -o report.html     # Custom output path
vlayer report <path> --org "Company"    # Set organization name

# White-label branding (agencies / resellers)
vlayer report <path> --brand-name "Acme Health" --brand-logo ./logo.png
vlayer scan <path> -f html --brand-name "Acme Health" --brand-logo ./logo.svg

# Training
vlayer training                         # Start interactive training
vlayer training --status                # Show what is completed

# Templates
vlayer templates list                   # List available templates
vlayer templates export irp             # Export Incident Response Plan
vlayer templates export baa             # Export the verification letter for business associates

# Baseline
vlayer baseline <path>                  # Generate baseline
vlayer scan <path> --baseline .vlayer-baseline.json # Scan with baseline

# Configuration
vlayer init                             # Generate .vlayerrc.json
```

**Exit codes:**
- `0` - No critical issues
- `1` - Critical issues found (useful for CI/CD)

---

## ⚙️ CI/CD Integration

### GitHub Actions

```yaml
name: HIPAA Compliance
on: [push, pull_request]

jobs:
  vlayer-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '22'
      - run: npx verification-layer scan ./src
```

### Pre-commit Hook

```bash
printf '#!/bin/sh\nnpx verification-layer scan ./src\n' > .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit

# A commit now stops when the scanner finds a critical issue
```

---

## 🔍 VS Code Extension

Real-time HIPAA compliance feedback in your editor:

```bash
# Install from the vscode-extension directory
cd vscode-extension
npm install
npm run compile
```

**Features:**
- ✅ Real-time scanning on file save
- ✅ Inline diagnostics with severity markers
- ✅ Hover tooltips with HIPAA references
- ✅ Quick-fix actions for auto-remediation
- ✅ Status bar compliance score
- ✅ Commands: "VLayer: Scan Current File", "VLayer: Scan Workspace"

---

## 🤖 AI Review (Optional)

**The AI is off until you ask for it.** Unless you do, your code stays on your computer, even if you have an Anthropic key set.

```bash
# It uses your own key
export ANTHROPIC_API_KEY="sk-ant-..."

# Ask Claude to look for false positives. Works with scan, score, report, baseline and watch
vlayer scan ./src --ai

# Ask Claude to look for problems the patterns miss
vlayer ai-scan ./src

# Change its spending limit, in cents
vlayer ai-scan ./src --budget 100
```

**What it sends to Anthropic:**
- `--ai` sends each finding with the 20 lines around it, for up to 50 findings. `ai-scan` sends whole files, up to 20
- It tells you before it sends anything
- It first replaces what looks like a password, a key, an SSN, email, phone number, date of birth, MRN or IP address. It can miss some, and it doesn't look for names, so don't use it on files with real patient data
- `ai-scan` stops when the estimated cost reaches your limit: $0.50, unless you change it

What Claude calls a false positive leaves the report, and it can be wrong. To keep those too, put `"ai": { "filterFalsePositives": false }` in `.vlayerrc.json`.

To use the AI in every scan of a project, put `"enabled": true` there. To make sure it's never used, put `false`: it wins over `--ai`. To skip it once, add `--no-ai`.

---

## 📝 Configuration

Create `.vlayerrc.json` in your project root:

```json
{
  "exclude": ["**/*.test.ts", "**/__mocks__/**"],
  "ignorePaths": ["sample-data", "fixtures"],
  "safeHttpDomains": ["my-internal-cdn.com"],
  "contextLines": 3,
  "categories": ["phi-exposure", "encryption", "access-control"],
  "branding": {
    "name": "Acme Health Devs",
    "logo": "./assets/logo.png"
  }
}
```

---

## 🏷️ White-Label Reports

Agencies and resellers can put **their own brand** on the HTML and PDF reports.

```bash
vlayer report ./src --brand-name "Acme Health Devs" --brand-logo ./logo.png
vlayer report ./src -f pdf --brand-name "Acme Health Devs" --brand-logo ./logo.png
vlayer scan   ./src -f html --brand-name "Acme Health Devs" --brand-logo ./logo.svg
```

Or set it once in `.vlayerrc.json`:

```json
{ "branding": { "name": "Acme Health Devs", "logo": "./logo.png" } }
```

Behavior:

- **Cover / header**: your logo on top, your name shown as **"Prepared by …"**.
- **Page footer**: `Prepared by {brand} · Powered by VLayer` (repeats on every printed/PDF page).
- **Precedence**: CLI flags (`--brand-name`, `--brand-logo`) override the config block.
- **Logos**: `.png`, `.jpg`/`.jpeg`, `.svg` are accepted (PDF embeds PNG/JPG; SVG is used in HTML only).
- **Safe by default**: a missing or unsupported logo prints a warning and the report
  still generates without it — the scan never breaks. Brand names are HTML-escaped.
- **No branding** → reports render exactly as before (default VLayer presentation).

---

## 🏗️ Auto-Fix

Automatically remediate common vulnerabilities:

```bash
vlayer scan ./my-app --fix
```

| Issue | Auto-Fix Applied |
|-------|------------------|
| SQL injection | Convert to parameterized query |
| Hardcoded password | Replace with `process.env.PASSWORD` |
| Hardcoded API key | Replace with `process.env.API_KEY` |
| HTTP URL | Upgrade to HTTPS |
| innerHTML | Replace with `textContent` |
| PHI in console.log | Comment out with review marker |

---

## 📚 HIPAA References

Each finding maps to specific HIPAA regulations:

| Reference | Requirement |
|-----------|-------------|
| §164.502, §164.514 | PHI disclosure and de-identification |
| §164.312(a)(1) | Access control mechanisms |
| §164.312(a)(2)(iv) | Encryption and decryption |
| §164.312(b) | Audit controls |
| §164.312(d) | Person or entity authentication |
| §164.312(e)(1) | Transmission security |
| §164.530(j) | Documentation retention (6 years) |

---

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

```bash
# Development
npm install
npm run dev      # Watch mode
npm run test     # Run tests
npm run lint     # Lint code
npm run typecheck # Type check
```

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 📧 Contact

- **Email**: [hello@vlayer.app](mailto:hello@vlayer.app)
- **Support**: [GitHub Issues](https://github.com/Francosimon53/verification-layer/issues)

---

<p align="center">
  <strong>Built for healthcare developers who take compliance seriously.</strong>
  <br><br>
  <a href="https://vlayer.app/scanner">Website</a> •
  <a href="https://github.com/Francosimon53/verification-layer/issues">Report Bug</a> •
  <a href="https://github.com/Francosimon53/verification-layer/issues">Request Feature</a>
</p>

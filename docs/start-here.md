# Start Here in 2 Minutes

Get your first HIPAA compliance scan running in under 2 minutes. No signup, no configuration.

---

## Try in your browser (30 seconds)

No install needed. Paste any code snippet and see the findings instantly:

**[Open the playground](https://play.vlayer.app)**

---

## Scan your project (2 minutes)

### Step 1: Run your first scan

```bash
npx verification-layer scan ./src
```

The scanner reads every file in `./src` and prints findings grouped by severity: Critical, High, Medium, Low.

### Step 2: Get your compliance score

```bash
npx verification-layer score ./src
```

Returns a 0–100 HIPAA compliance score with a letter grade (A–F) and a breakdown by category.

### Step 3: Generate an HTML report

```bash
npx verification-layer scan ./src -f html -o hipaa-report.html
```

Opens a self-contained HTML report with findings, remediation guides, and HIPAA references. Share it with your team or compliance officer.

### Step 4 (optional): Auto-fix what you can

```bash
npx verification-layer scan ./src --fix
```

The scanner applies safe, automatic fixes where possible — adding `httpOnly` to cookies, replacing `md5` with `sha256`, masking PHI in logs, and more. Review the changes before committing.

---

## What gets scanned

The scanner checks your code against 143 rules (137 pattern-based + 6 AI-powered) across the 5 HIPAA compliance categories:

| Category | What it checks |
|----------|---------------|
| **PHI Exposure** | SSN, MRN, DOB, diagnosis codes in logs, URLs, headers, localStorage, cookies, email templates, error messages |
| **Encryption** | Weak crypto (MD5, SHA1, DES, RC4), disabled SSL/TLS, unencrypted backups, HTTP endpoints |
| **Access Control** | Missing authentication, CORS wildcards, hardcoded admin roles, session misconfiguration, auth bypass |
| **Audit Logging** | Unlogged CRUD operations on PHI, missing auth event logging, no logging framework detected |
| **Data Retention** | Records set to be deleted in under 6 years (our limit, not HIPAA's), bulk deletes without audit trail, disabled backups, PHI caching |

---

## Next steps

- **[Add to CI/CD](https://github.com/Francosimon53/verification-layer#github-actions)** — Block non-compliant code on every PR with GitHub Actions
- **Custom rules** — Write yours in YAML, check them with `npx verification-layer rules validate my-rules.yaml` and use them with `npx verification-layer scan . --rules my-rules.yaml`
- **PDF report and HIPAA templates** — `npx verification-layer report . -f pdf` and `npx verification-layer templates list`

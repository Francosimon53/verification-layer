import { describe, expect, it } from 'vitest';
import { sanitizeCodeForLLM } from '../../src/ai/sanitizer.js';

const clean = (code: string, file = 'src/app.ts') => sanitizeCodeForLLM(code, file).sanitizedCode;

// Put together here, so nobody's scanner takes this file for a leak.
const random = 'Zx9Qv7Lm2Tr8Kp4Wd6Yb3Nc5Hf1Jg0Sa';
const hex = '9f86d081884c7d659a2feaa0c55ad015';
const key = (...parts: string[]) => parts.join('');
const pem = (kind: string, body: string) => `-----BEGIN ${kind} KEY-----\n${body}\n-----END ${kind} KEY-----`;

describe('passwords and keys are replaced before code goes to the AI', () => {
  it.each<[what: string, secret: string, code: string, file?: string]>([
    // Given a name
    ['a field', 'hunter2', `const pool = new Pool({ user: 'admin', password: 'hunter2' });`],
    ['a constant', 'Tr0ub4dor&3', `const DB_PASSWORD = "Tr0ub4dor&3";`],
    ['a typed constant', 'hunter2', `const password: string = 'hunter2';`],
    ['a template', 'hunter2', 'const clientSecret = `hunter2`;'],
    ['JSON', 'hunter2', `{"user": "admin", "password": "hunter2"}`, 'config.json'],
    ['one with a quote inside', 'hun', String.raw`const password = 'hun\'ter2';`],
    ['one on the next line', 'hunter2hunter2', `const apiKey =\n  'hunter2hunter2';`],
    ['a short name', 'hunter2', `const pwd = 'hunter2'`],
    ['a name that ends in pass', 'hunter2', `smtpPass: 'hunter2'`],
    ['a list', 'hunter3', `const passwords = ['hunter2', 'hunter3'];`],
    ['a fallback', 'hunter2', `const pw = process.env.DB_PASSWORD || 'hunter2';`],
    ['a newer fallback', 'hunter2', `const pw = process.env.DB_PASSWORD ?? "hunter2";`],
    ['a comparison', 'letmein', `if (req.body.password === 'letmein') login();`],
    ['a comparison the other way round', 'letmein', `if ('letmein' === password) login();`],
    ['a call', 'hunter2', `user.setPassword('hunter2');`],
    ['a second argument', 'hunter2', `await bcrypt.compare(password, 'hunter2');`],
    ['a comment', 'hunter2', `// the admin password is "hunter2"`],
    ['Python', 'hunter2', `password = os.getenv("DB_PASSWORD", "hunter2")`, 'settings.py'],
    ['Java', 'letmein', `if (password.equals("letmein")) {`, 'Login.java'],
    ['Go', 'hunter2', 'password := "hunter2"', 'main.go'],
    ['Go with its type', 'hunter2', 'var password string = "hunter2"', 'main.go'],
    ['PHP', 'hunter2', `$password = 'hunter2';`, 'db.php'],
    ['Ruby', 'hunter2', `:password => 'hunter2'`, 'db.rb'],
    ['SQL', 'hunter2', `CREATE USER app WITH PASSWORD 'hunter2';`, 'init.sql'],
    ['an authorization header', 'dXNlcjpwYXNz', `headers: { Authorization: 'Basic dXNlcjpwYXNz' }`],

    // Inside an address or a command
    ['an address', 'hunter2', `connect('postgres://app:hunter2@localhost:5432/patients')`],
    ['an address with @ in the password', 'hunt@er2', `connect("mysql://app:hunt@er2@db/patients")`],
    ['an address in a comment', 'hunter2', `// psql postgres://app:hunter2@db/patients`],
    ['an address with a variable in it', 'hunter2', 'const url = `mongodb+srv://app:hunter2@${host}/patients`;'],
    ['a key in a query', 'abc123def', `fetch('https://api.example.com/v1?page=1&api_key=abc123def')`],
    ['a connection string', 'hunter2', `"Server=db;Database=patients;User Id=sa;Password=hunter2;"`, 'appsettings.json'],
    ['a connection string with spaces', 'hunter2', `"host=db user=app password=hunter2 dbname=patients"`],
    ['a command', 'hunter2', `exec('mysqldump --password=hunter2 patients')`],
    ['a command with a space', 'hunter2', `exec("tool --api-key hunter2 patients")`],

    // Without quotes, in the files that don't use them
    ['YAML', 'hunter2', `db:\n  user: app\n  password: hunter2\n`, 'config.yml'],
    ['YAML with a comment', 'hunter2', `password: hunter2 # change me`, 'config.yaml'],
    ['Docker Compose', 'hunter2', `environment:\n  - POSTGRES_PASSWORD=hunter2`, 'docker-compose.yml'],
    ['an .env file', 'hunter2', `DB_PASSWORD=hunter2`, 'prod.env'],
    ['an .env file, whatever the name', 'hunter2', `export FOO=hunter2`, '.env.local'],
    ['a properties file', 'hunter2', `spring.datasource.password=hunter2`, 'app.properties'],
    ['a shell script', 'hunter2', `export DB_PASSWORD=hunter2`, 'deploy.sh'],
    ['Terraform', 'hunter2', `  password = "hunter2"`, 'main.tf'],
    ['a number', '48213377', `password: 48213377`, 'config.yml'],
    ['a number in code', '48213377', `const pin = 48213377;`],
    ['a default in Docker Compose', 'hunter2', 'POSTGRES_PASSWORD: ${DB_PASSWORD:-hunter2}', 'docker-compose.yml'],
    ['Kubernetes', 'hunter2', `env:\n  - name: DB_PASSWORD\n    value: hunter2`, 'deployment.yaml'],
    ['Kubernetes, in quotes', 'hunter2', `- name: DB_PASSWORD\n  value: "hunter2"`, 'deployment.yaml'],
    ['an AWS task', 'hunter2', `{"name": "DB_PASSWORD", "value": "hunter2"}`, 'task.json'],
    ['XML', 'hunter2', `<server><password>hunter2</password></server>`, 'settings.xml'],
    ['a field of a form', 'hunter2', `<input name="password" value="hunter2" />`],
    ['a comment with no quotes', 'hunter2', `const a = 1; // password: hunter2`],
    ['a comment in Python', 'hunter2', `# password = hunter2\nconnect()`, 'db.py'],
    ['a block comment', 'hunter2', `/**\n * password: hunter2\n */`],
    ['curl', 'hunter2', `curl -u admin:hunter2 https://api.example.com`, 'seed.sh'],
    ['curl with a header', 'Abc123Def456', `curl -H "Authorization: Bearer Abc123Def456" https://api.example.com`, 'seed.sh'],
    ['SQL in MySQL', 'hunter2', `CREATE USER app IDENTIFIED BY 'hunter2';`, 'init.sql'],
    ['PHP with define', 'hunter2', `define('DB_PASSWORD', 'hunter2');`, 'config.php'],
    ['a key in quotes', 'hunter2', `headers: { 'x-api-key': 'hunter2' }`],
    ['a header that is compared', 'hunter2', `if ('hunter2' === req.headers['x-api-key']) next();`],
    ['JSON inside a text', 'hunter2', String.raw`body: "{\"user\":\"admin\",\"password\":\"hunter2\"}"`],
    ['one that starts with $', '$dollar99', `password: '$dollar99'`],
    ['SQL inside code', 'hunter2', `db.query("ALTER USER app WITH PASSWORD 'hunter2'")`],
    ['one that starts with a sign', 'hunter2', `password: '+hunter2!'`],
    ['after a word with an apostrophe', 'hunter2', `// don't ship this\nconst password = 'hunter2';`],
    ['in the same line as an apostrophe', 'hunter2', `/* don't */ const password = "hunter2"; // won't`],

    // Known by how they start, whatever they are called
    ['an Anthropic key', random, `const k = '${key('sk-', 'ant-api03-', random)}';`],
    ['an OpenAI key', random, `client(${key('"sk-', 'proj-', random)}")`],
    ['a Stripe key', random, `// ${key('sk_', 'live_', random)}`],
    ['a GitHub token', random, `git clone https://${key('gh', 'p_', random)}@github.com/a/b`],
    ['a Slack token', 'abcdefghijkl', `post(${key('"xo', 'xb-1234567890-abcdefghijkl')}")`],
    ['a Google key', random, `init('${key('AI', 'za', random)}')`],
    ['an AWS key', 'ABCDEFGHIJKLMNOP', `x = ${key('AK', 'IA', 'ABCDEFGHIJKLMNOP')}`],
    ['a JSON web token', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', `const t = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.${random}';`],
    ['a private key', 'MIIEvQ', `const k = \`${pem('PRIVATE', 'MIIEvQIBADANBgkq\nhkiG9w0BAQEFAASC')}\`;`],
    ['a private key in one line', 'MIIEvQ', `{"k": "-----BEGIN RSA PRIVATE KEY-----\\nMIIEvQIBADANBgkq\\n-----END RSA PRIVATE KEY-----\\n"}`, 'a.json'],
    ['a private key cut short', 'MIIEvQ', `-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n`, 'key.ts'],

    // Known by looking random
    ['a random text under any name', random, `const x = '${random}';`],
    ['a hexadecimal one', hex, `verify("${hex}")`],
  ])('%s', (_what, secret, code, file) => {
    expect(clean(code, file)).not.toContain(secret);
  });

  it('hides every line of a private key, and the lines after it keep their number', () => {
    const body = 'MIIEvQIBADANBgkq\nhkiG9w0BAQEFAASC\nBKcwggSjAgEAAoIB';
    const before = `const a = 1;\nconst k = \`${pem('EC PRIVATE', body)}\`;\nconst b = 2;`;
    const after = clean(before);
    for (const line of body.split('\n')) expect(after).not.toContain(line);
    expect(after.split('\n')).toHaveLength(before.split('\n').length);
    expect(after.split('\n').at(-1)).toBe('const b = 2;');
  });

  it('leaves the name and the quotes, so the AI can still tell what it is', () => {
    expect(clean(`password: 'hunter2',`)).toBe(`password: '[SECRET_1]',`);
    expect(clean(`'postgres://app:hunter2@db/patients'`)).toBe(`'postgres://app:[SECRET_1]@db/patients'`);
  });

  it('counts them apart from patient data', () => {
    const { phiFound, secretsFound } = sanitizeCodeForLLM(`const a = { ssn: '123-45-6789', password: 'hunter2' };`, 'a.ts');
    expect({ phiFound, secretsFound }).toEqual({ phiFound: 1, secretsFound: 1 });
  });

  it('cleaning twice changes nothing more', () => {
    const once = clean(`const db = 'postgres://app:hunter2@db/x';\nconst password = 'hunter2';`);
    expect(clean(once)).toBe(once);
  });
});

describe('code with no secrets goes as it is', () => {
  it.each<[code: string, file?: string]>([
    ['password: string;'],
    ['password: z.string().min(8),'],
    ['const { password } = req.body;'],
    ['const hash = await bcrypt.hash(password, 12);'],
    ["import { hashPassword } from './auth/password';"],
    ['<input type="password" name="password" />'],
    ['password: process.env.DB_PASSWORD,'],
    ["localStorage.setItem('token', token);"],
    ["log('Token: ' + token + ' for ' + name);"],
    ["fetch('/login?token=' + encodeURIComponent(token) + '&page=' + page);"],
    ["<input type={showPassword ? 'text' : 'password'} />"],
    ["const label = isToken ? 'Token' : 'Key';"],
    ["const MAX_TOKENS = 4096;"],
    ["if (typeof token !== 'string') return null;"],
    ["const raw = Buffer.from(token, 'base64url');"],
    ["type Result = 'pass' | 'fail' | 'not run';"],
    ['{\n  "id": "hardcoded-password",\n  "category": "access-control"\n}', 'rules.json'],
    ["const titles = ['Hardcoded password', 'Patient data in a log'];"],
    ["const result = allowed ? 'pass' : 'fail';"],
    ["save(a);\nconst token = jwt.sign({ id: user.id }, secret, { expiresIn: '30d' });"],
    ["save(a);\nconst secret = import.meta.env.VITE_API_KEY;"],
    ["// There is no need to pass `betas` here."],
    ["const tokenExpiry = 3600;"],
    ["jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '30d' });"],
    ["createHash('md5').update(password).digest('hex');"],
    ["if (user.role !== 'admin') return deny('Not allowed');"],
    ["// The password must have 8 characters. See https://example.com/help/passwords"],
    ["const migration = '20240115123000_create_patients_table.sql';"],
    ["import { sha256WithRSAEncryption } from './crypto/sha256WithRSAEncryption';"],
    ["const token = localStorage.getItem('token');"],
    ["app.post('/reset-password', requireRole('doctor'), handler);"],
    ['const url = `postgres://${user}:${password}@${host}/patients`;'],
    ['headers: { Authorization: `Bearer ${token}` },'],
    ['password = os.environ["DB_PASSWORD"]', 'settings.py'],
    ['connect(user=user, password=password, host=host)', 'db.py'],
    ["author: 'Jane', authenticated: 'yes', bypass: 'no', compass: 'north'"],
    ["key: 'patients', sortKey: 'name', primaryKey: 'id'"],
    ["const xmlns = 'http://www.w3.org/2000/svg';"],
    ["fetch('http://api.example.com/v1/patients?page=2');"],
    ["import PatientCard from '../components/dashboard/PatientAppointmentCard2';"],
    ["const greeting = 'Welcome back to your patient portal';"],
    ["console.log('Patient', patient.name);"],
    ['if (password.length < 8) throw new Error("Too short");'],
    ['password: ${{ secrets.DB_PASSWORD }}', 'deploy.yml'],
    ['password: ${DB_PASSWORD}', 'docker-compose.yml'],
    ['password:', 'config.yml'],
    ['DB_PASSWORD=$1', 'deploy.sh'],
  ])('%s', (code, file) => {
    expect(clean(code, file)).toBe(code);
  });
});

describe('patient data is still replaced', () => {
  it.each([
    ['123-45-6789', `ssn: '123-45-6789'`],
    ['jane@example.com', `mail('jane@example.com')`],
    ['555-123-4567', `call('555-123-4567')`],
    ['07/17/1990', `born: '07/17/1990'`],
    ['12345678', `// MRN: 12345678`],
    ['10.0.0.12', `host: '10.0.0.12'`],
  ])('%s', (data, code) => {
    expect(clean(code)).not.toContain(data);
  });
});

// A file that takes minutes is a scan that hangs. 1 MB is the most the scanner reads.
it.each<[what: string, piece: string]>([
  ['minified code', `a({b:"c",password:'x',d:'e f'},"don't");`],
  ['a drawing', 'M12.5-3.2c1.1-2.2,4.4-5.5'],
  ['a long number', '1.'],
  ['JSON inside a text', String.raw`{\"a\":\"b\"},`],
  ['one long word', 'aB3'],
  ['addresses', '://a:b'],
  ['keys that never end', '-----BEGIN PRIVATE KEY-----'],
])('1 MB of %s in one line takes no time', (_what, piece) => {
  const code = piece.repeat(Math.ceil(1_000_000 / piece.length));
  const start = performance.now();
  clean(`"${code}"`);
  expect(performance.now() - start).toBeLessThan(5_000);
}, 20_000);

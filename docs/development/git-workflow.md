# Git Contribution Workflow

SkillSwap follows a structured Git workflow with `main` (production), `develop` (integration), and short-lived topic branches.

---

## 1. Branch Strategy

- **`main`**: Protected release branch. Never push directly to `main`.
- **`develop`**: Integration branch where all feature, fix, CI, and docs PRs merge. Never push directly to `develop`.
- **Feature / Topic Branch Naming:**
  - `feat/<scope>` (e.g., `feat/strict-dashboard-role-isolation`)
  - `fix/<scope>` (e.g., `fix/session-status-guard`)
  - `docs/<scope>` (e.g., `docs/m4/integration-guide`)
  - `ci/<scope>` (e.g., `ci/m4/github-actions`)
  - `test/<scope>` (e.g., `test/m4/regression-foundation`)

---

## 2. Standard Development Workflow

### 1. Fetch & Pull Latest `develop`
```bash
git fetch origin
git checkout develop
git pull origin develop
```

### 2. Create a Topic Branch
```bash
git checkout -b feat/your-feature-name
```

### 3. Make Changes & Verify Locally
Run builds and tests before committing:
```bash
npm run build
npm --prefix server test
```

### 4. Stage & Commit (Conventional Commits)
Check `git status` first to ensure no `.env` files, `node_modules/`, or `dist/` artifacts are included:
```bash
git status
git add <file1> <file2>
git commit -m "feat: concise description of change"
```

### 5. Push Branch to Origin
```bash
git push -u origin feat/your-feature-name
```

### 6. Open a Pull Request
- Open a PR on GitHub targeting **`develop`** (not `main`).
- Wait for **SkillSwap CI** (`Frontend Checks` and `Backend Checks & Tests`) to report green.
- Request code review, address review comments with follow-up commits, and merge into `develop` after approval.

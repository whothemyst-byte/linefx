# Secret scan

Date: 2026-12-30

## Command

PowerShell:

```powershell
$commits = git -C C:\Users\admin\Desktop\Quansynd\Cube rev-list --all
$pattern = '(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,}|BEGIN (RSA|OPENSSH|EC|DSA) PRIVATE KEY|-----BEGIN PRIVATE KEY|AIza[0-9A-Za-z_-]{35}|sk-[A-Za-z0-9]{20,})'
$matches = foreach ($c in $commits) {
  git -C C:\Users\admin\Desktop\Quansynd\Cube grep -I -n -E $pattern $c -- 2>$null
}
"COMMITS=$($commits.Count)"
"MATCHES=$($matches.Count)"
$matches
```

## Result

- Commits scanned: 329
- Pattern matches: 0
- Result: no matches for the configured secret patterns.

## Limitations

- This scan checks all reachable commits in local Git history, including
  branches/tags known to this repository.
- It checks text blobs only (`git grep -I`), not binary files.
- It uses fixed patterns for AWS access keys, GitHub tokens, private-key headers,
  Google API keys, and OpenAI-style keys. It does not detect every possible
  secret format, encoded secrets, passwords, database URLs, or secrets added
  after the scan.
- A zero result does not prove that no secrets ever existed. Rotate any
  credential that is suspected or exposed regardless of scan output.

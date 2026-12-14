# Security exceptions

## SNYK-JS-FFLATE-22392372

- Approved explicitly by the user on 2026-11-10; expires 2026-12-10.
- High-severity excessive memory allocation in fflate 0.8.3 unzipSync when parsing attacker-controlled ZIP entry sizes. No patched release was listed during review.
- Scope: this advisory only, including direct fflate and transitive paths through manifold-3d and @types/three. No severity threshold change or source-scan exclusion.
- Production uses zipSync and strToU8 to generate archives. unzipSync calls occur only in tests and the release smoke script to verify self-generated archives. Manifold's optional 3MF archive helpers are not imported by this app.
- Imports remain JSON-only. Do not add ZIP/3MF intake while this exception is active. Reassess before any archive-reading feature or dependency usage change.
- Follow-up: adopt a patched upstream version when available, or evaluate zip.js migration and separately resolve transitive paths. zip.js 2.24.0 standalone high-threshold dependency scan passed; migration is not implemented.
- Remove this exception when fixed; review by expiry even if upstream remains unpatched. This is risk acceptance for the stated use, not a claim that fflate is vulnerability-free.
- Advisory: https://security.snyk.io/vuln/SNYK-JS-FFLATE-22392372

## 2026-12-01 patched dependencies
The Bottom editor release scan found new critical/high findings in Vite 8.3.6, cross-spawn 7.0.6 and ws 8.21.0. Updated Vite to 8.3.7 and pinned affected transitive versions to cross-spawn 7.1.1 and ws 8.23.0 through targeted pnpm overrides. No new ignores were added. SCA rerun passes (288 dependencies); existing write-only fflate exception remains unchanged.

## 2026-12-04 — fflate ZIP64 entry-count denial of service
- SNYK-JS-FFLATE-23401432 / CVE-2026-142183; high severity; no fixed version.
- User explicitly approved exception and deployment on December 4, expiring December 10, 2026 (UTC), matching existing archive-extraction exception.
- Vulnerable unzip/unzipSync trusts ZIP64 entry count and can block the event loop. Production src/export.ts uses zipSync/strToU8 only. unzipSync occurs in tests and scripts/check-mcp.ts for app-generated archives. User imports remain JSON-only. No ZIP/3MF intake.
- Do not add archive intake under this exception. Reassess upstream fix or replace library before allowing untrusted archives.
- Source: https://security.snyk.io/vuln/SNYK-JS-FFLATE-23401432

## 2026-12-12 — exceptions retired and dependencies patched
- Removed both expired fflate ignores. SNYK-JS-FFLATE-22392372 has been revoked by Snyk; SNYK-JS-FFLATE-23401432 is fixed in 0.8.4. Updated direct and transitive fflate to 0.8.4.
- Updated the existing targeted undici override from 7.30.2 to 7.30.4 to address new high/critical findings in Wrangler’s development dependency tree.
- No new security exceptions. Archive imports remain unsupported; any future untrusted archive intake still requires its own review.

# Skill Registry — MascotitaIA

Generated: 2026-03-29
Persistence mode: engram

## Applicable Skills

| Skill | Path | When to use |
|-------|------|-------------|
| hono-core | `C:/Users/luisg/.claude/skills/hono-core/SKILL.md` | Backend work with Hono (routes, middleware, handlers, SSE) |
| nextjs-react-typescript | `C:/Users/luisg/.claude/skills/nextjs-react-typescript/SKILL.md` | Frontend work with Next.js App Router, React, TypeScript, Tailwind |
| next-best-practices | `C:/Users/luisg/.claude/skills/next-best-practices/SKILL.md` | Next.js file conventions, RSC boundaries, data patterns, route handlers |
| frontend-patterns | `C:/Users/luisg/.claude/skills/frontend-patterns/SKILL.md` | React state management, performance optimization, component patterns |
| frontend-ui-dark-ts | `C:/Users/luisg/.claude/skills/frontend-ui-dark-ts/SKILL.md` | Dark-themed UI components with Tailwind and Framer Motion |
| skill-creator | `C:/Users/luisg/.claude/skills/skill-creator/SKILL.md` | Creating new agent skills |
| judgment-day | `C:/Users/luisg/.claude/skills/judgment-day/SKILL.md` | Parallel adversarial review of code changes |
| branch-pr | `C:/Users/luisg/.claude/skills/branch-pr/SKILL.md` | PR creation workflow (issue-first enforcement) |
| issue-creation | `C:/Users/luisg/.claude/skills/issue-creation/SKILL.md` | GitHub issue creation workflow |

## Compact Rules

### hono-core
- Use `c.req.valid('json')` (not `c.req.json()`) when @hono/zod-validator is used on the route
- Return `c.json(...)` always — never raw Response unless streaming
- Route factories: `const router = new Hono()` + `export { router as xyzRouter }`
- Middleware order matters: register before routes

### nextjs-react-typescript
- App Router only — no Pages Router patterns
- Server Components by default; add `'use client'` only when needed (interactivity, hooks, browser APIs)
- Co-locate page-specific components in the route folder; shared components in `src/components/`
- Use `fetch` with Next.js cache options in Server Components; avoid client-side fetching for initial data

### next-best-practices
- `loading.tsx` / `error.tsx` / `not-found.tsx` per route segment
- `generateMetadata` for dynamic metadata — never `<title>` in JSX
- Images: always `next/image`; set `width`/`height` or `fill` + parent `relative`
- Route Handlers in `app/api/**/route.ts` — use named exports (`GET`, `POST`, etc.)

### frontend-patterns
- Container/Presentational: containers own data fetching and state; presentational components are pure
- Lift state to the lowest common ancestor — avoid prop drilling beyond 2 levels (use context or Zustand)
- Memoize expensive computations with `useMemo`; stable callbacks with `useCallback` for child prop stability

## Excluded

- `sdd-*` — SDD workflow skills (orchestrator handles these)
- `_shared` — shared conventions, not a skill
- `find-skills` — meta skill
- `go-testing` — not applicable (no Go in this project)

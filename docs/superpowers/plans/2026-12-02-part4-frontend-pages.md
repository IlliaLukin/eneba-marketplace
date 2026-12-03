# Part 4: Frontend Pages & End-to-End Purchase Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement every user-facing page in `frontend/src/pages/` matching the Eneba purchase flow: dynamic `HomePage`, filterable `StorePage`, multi-seller `ProductPage`, `LoginPage`/`RegisterPage` with safe redirect, simulated `CheckoutPage`, and `OrderDetailPage`/`OrdersPage` with digital key reveal & copy.

**Architecture:** Dedicated page modules under `frontend/src/pages/` wired into `frontend/src/App.tsx`. All data comes from the Go REST API (`src/api/client.ts`); URL query parameters keep `StorePage` filters bookmarkable and shareable.

**Tech Stack:** React 19, TypeScript, React Router 7, Tailwind CSS v4, `lucide-react`.

## Global Constraints
- Zero hardcoded products or homepage sections on the frontend.
- Preserve `?redirect=` safely (must start with `/`, never `//`) across `/login` and `/register`.
- Strict `oxlint` and `tsc -b` clean compilation.

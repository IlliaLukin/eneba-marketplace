# Part 3: Eneba Design System & Frontend Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the React + TypeScript frontend foundation in `eneba.com` styling: Vite + Tailwind setup, Eneba color/type tokens, typed API client, Auth & Cart contexts, global Header with typo-tolerant live SearchBar, slide-over CartDrawer, Footer, and reusable ProductCard / OfferRow primitives.

**Architecture:** `frontend/src/` split cleanly into `api/` (types + HTTP client), `context/` (`AuthContext`, `CartContext`), `utils/` (`formatCents`, platform styling helpers), `components/ui/` (`ProductCard`, `OfferRow`, `Badge`, `Skeleton`), `components/layout/` (`Header`, `SearchBar`, `CartDrawer`, `Footer`, `Layout`), and `components/auth/` (`ProtectedRoute`). Vite dev server proxies `/api` and `/health` to `http://localhost:8080`, while production uses `VITE_API_URL`.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, `react-router-dom`, `lucide-react`.

## Global Constraints
- Strictly follow `eneba.com` design language across every screen (`#4618AC`, `#1F0A4E`, `#2A125C`, `#130833`, `#FAD318`, `#00E5B0`).
- Zero hardcoded catalog or homepage data.
- Split `AuthContext` and `CartContext` to avoid unnecessary re-render cascades.
- Keep `tsc -b` and `vite build` 100% clean.

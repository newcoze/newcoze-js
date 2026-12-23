# Contributing to newcoze-js

## Prerequisites

- Node.js 18 or newer (the package targets `>=18`)

## Setup

```bash
npm install
```

## Common tasks

```bash
npm run typecheck   # TypeScript type check (src + tests)
npm test            # Run the vitest suite once
npm run test:watch  # Run the vitest suite in watch mode
npm run build       # Build cjs / esm / umd + type declarations with rslib
npm run format      # Format the repository with prettier
```

## Scope

This package implements the Newcoze OpenAPI v1 contract only. Before adding a
method, check the contract in `newcoze/docs/openapi.md`; anything outside the 11
documented endpoints does not belong here.

## Pull requests

1. Keep the change set scoped to a single topic.
2. Add or update unit tests for every behavioural change.
3. Make sure `npm run typecheck && npm test && npm run build` passes locally.

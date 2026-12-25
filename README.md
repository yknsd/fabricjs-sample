# Fabric.js Image Editor

A browser-based image editor built with [Fabric.js](https://github.com/fabricjs/fabric.js) and Vue.
Images are processed in the browser and are never uploaded.

## Features

- Filters (sepia, grayscale, invert, noise, pixelate)
- Text with font, size, color, style and alignment
- Free drawing
- Export to JPEG, PNG, SVG and JSON (JPEG and PNG keep the source resolution, up to 4096px)

## Tech stack

Vue 3, TypeScript, Fabric.js 7, Pinia, Tailwind CSS 4, Vite, Vitest, Playwright

## Development

Requires Node.js 24 or later. [Corepack](https://github.com/nodejs/corepack) provides the pinned version of pnpm.

```sh
corepack enable
pnpm install
pnpm dev
```

| Command          | Description          |
| ---------------- | -------------------- |
| `pnpm build`     | Build for production |
| `pnpm lint`      | Run ESLint           |
| `pnpm typecheck` | Check types          |
| `pnpm test`      | Run unit tests       |
| `pnpm test:e2e`  | Run end-to-end tests |
| `pnpm format`    | Format the code      |

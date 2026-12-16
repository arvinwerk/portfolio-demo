// @vitest-environment node

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const packAction = readFileSync(path.join(process.cwd(), ".github", "actions", "pack", "action.yml"), "utf8");

function packCopyScript(): string {
  const start = packAction.indexOf("mkdir -p release/.next");
  const end = packAction.indexOf("tar -C release");
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return packAction.slice(start, end);
}

function seedReleaseTree(root: string, withPublic: boolean): void {
  mkdirSync(path.join(root, ".next", "standalone"), { recursive: true });
  mkdirSync(path.join(root, ".next", "static"), { recursive: true });
  mkdirSync(path.join(root, "content"), { recursive: true });
  mkdirSync(path.join(root, "qwen"), { recursive: true });
  writeFileSync(path.join(root, ".next", "standalone", "server.js"), "server\n");
  writeFileSync(path.join(root, ".next", "static", "chunk.js"), "chunk\n");
  writeFileSync(path.join(root, "content", "personal.json"), "{}\n");
  writeFileSync(path.join(root, "qwen", "start.sh"), "#!/bin/sh\n");
  if (withPublic) {
    mkdirSync(path.join(root, "public"));
    writeFileSync(path.join(root, "public", "favicon.ico"), "icon\n");
  }
}

describe("pack action", () => {
  it("pakt de standalone release ook zonder public/", () => {
    const root = mkdtempSync(path.join(tmpdir(), "portfolio-pack-"));
    seedReleaseTree(root, false);

    const packed = spawnSync("bash", ["-euo", "pipefail", "-c", `${packCopyScript()}\ntar -C release -cJf portfolio.tar.xz .\n`], {
      cwd: root,
      encoding: "utf8",
    });

    expect(packed.status, packed.stderr).toBe(0);
    const listed = spawnSync("tar", ["-tJf", path.join(root, "portfolio.tar.xz")], { encoding: "utf8" });
    expect(listed.status, listed.stderr).toBe(0);
    expect(listed.stdout).toContain("./server.js");
    expect(listed.stdout).toContain("./content/personal.json");
    expect(listed.stdout).toContain("./qwen/start.sh");
    expect(listed.stdout).toMatch(/\.\/public\/?/);
  });

  it("neemt public/ mee als die map er is", () => {
    const root = mkdtempSync(path.join(tmpdir(), "portfolio-pack-public-"));
    seedReleaseTree(root, true);

    const packed = spawnSync("bash", ["-euo", "pipefail", "-c", `${packCopyScript()}\ntar -C release -cJf portfolio.tar.xz .\n`], {
      cwd: root,
      encoding: "utf8",
    });

    expect(packed.status, packed.stderr).toBe(0);
    const listed = spawnSync("tar", ["-tJf", path.join(root, "portfolio.tar.xz")], { encoding: "utf8" });
    expect(listed.stdout).toContain("./public/favicon.ico");
  });
});

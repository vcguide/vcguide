#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const positional = args.filter((a) => !a.startsWith("--"));

const rawSlug = positional[0];
const rawTitle = positional.slice(1).join(" ").trim();

if (!rawSlug) {
  console.error(
    'Uso: node .agents/skills/spec-kit/scripts/new-feature.mjs [--dry-run] <slug-da-feature> "<Título da Feature>"'
  );
  process.exit(1);
}

const cleanSlug = rawSlug
  .toLowerCase()
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9-]+/g, "-")
  .replace(/^-+|-+$/g, "");

if (!cleanSlug) {
  console.error("Slug inválido. Use letras minúsculas, números e hifens.");
  process.exit(1);
}

const repoRoot = path.resolve(import.meta.dirname, "../../../..");
const specifyDir = path.join(repoRoot, ".specify");
const templatesDir = path.join(specifyDir, "templates");
const featureStatePath = path.join(specifyDir, "feature.json");

if (!fs.existsSync(featureStatePath)) {
  console.error(`Arquivo não encontrado: ${featureStatePath}`);
  process.exit(1);
}

const featureState = JSON.parse(fs.readFileSync(featureStatePath, "utf-8"));
const nextId = Number(featureState.nextId || 1);
const paddedId = String(nextId).padStart(3, "0");
const featureDirName = `${paddedId}-${cleanSlug}`;
const specsBaseDir = path.join(repoRoot, featureState.specsDir || "specs");
const targetDir = path.join(specsBaseDir, featureDirName);

const title =
  rawTitle ||
  cleanSlug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
const today = new Date().toISOString().slice(0, 10);

const templateMappings = [
  { template: "spec-template.md", out: "spec.md" },
  { template: "plan-template.md", out: "plan.md" },
  { template: "tasks-template.md", out: "tasks.md" },
  { template: "checklist-template.md", out: "checklist.md" },
];

for (const item of templateMappings) {
  const tplPath = path.join(templatesDir, item.template);
  if (!fs.existsSync(tplPath)) {
    console.error(`Template ausente: ${tplPath}`);
    process.exit(1);
  }
}

if (fs.existsSync(targetDir)) {
  console.error(`Diretório da feature já existe: ${targetDir}`);
  process.exit(1);
}

if (dryRun) {
  console.log(
    JSON.stringify(
      {
        dryRun: true,
        featureDirName,
        targetDir,
        files: [
          ...templateMappings.map((m) => path.join(targetDir, m.out)),
          path.join(targetDir, "contracts", ".gitkeep"),
        ],
        nextState: {
          ...featureState,
          activeFeature: featureDirName,
          nextId: nextId + 1,
        },
      },
      null,
      2
    )
  );
  process.exit(0);
}

fs.mkdirSync(path.join(targetDir, "contracts"), { recursive: true });
fs.writeFileSync(path.join(targetDir, "contracts", ".gitkeep"), "", "utf-8");

for (const item of templateMappings) {
  const tplContent = fs.readFileSync(
    path.join(templatesDir, item.template),
    "utf-8"
  );
  const rendered = tplContent
    .replaceAll("<FEATURE_TITLE>", title)
    .replaceAll("<NNN-feature-slug>", featureDirName)
    .replaceAll("<YYYY-MM-DD>", today);
  fs.writeFileSync(path.join(targetDir, item.out), rendered, "utf-8");
}

featureState.activeFeature = featureDirName;
featureState.nextId = nextId + 1;
fs.writeFileSync(
  featureStatePath,
  `${JSON.stringify(featureState, null, 2)}\n`,
  "utf-8"
);

console.log(`Feature criada com sucesso em specs/${featureDirName}/`);

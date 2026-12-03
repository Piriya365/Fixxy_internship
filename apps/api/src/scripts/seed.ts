// Seeds the starter catalogue:  pnpm --filter @fixxy/api db:seed            (dry-run: prints what it would do)
//                               pnpm --filter @fixxy/api db:seed --apply    (writes to the Firestore project of FIREBASE_PROJECT_ID)
import { hasFlag, openScriptContext, printBanner } from "./cli.js";
import { seedProducts } from "./seed-data.js";

async function main(): Promise<void> {
  const apply = hasFlag(process.argv.slice(2), "apply");
  const ctx = await openScriptContext();
  try {
    printBanner("seed", ctx, apply);
    const result = await seedProducts(ctx.db, { apply });
    for (const name of result.toInsert) console.log(`  ${apply ? "inserted" : "would insert"}: ${name}`);
    for (const name of result.existing) console.log(`  already present: ${name}`);
    console.log(
      apply
        ? `Done: ${result.toInsert.length} inserted, ${result.existing.length} already present.`
        : `Dry run: ${result.toInsert.length} would be inserted, ${result.existing.length} already present. Re-run with --apply to write.`,
    );
  } finally {
    await ctx.close();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

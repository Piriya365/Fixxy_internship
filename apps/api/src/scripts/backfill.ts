// Adds the fields the new API expects to LEGACY products (category, stock, imageUrl).
//   pnpm --filter @fixxy/api db:backfill                       dry-run: lists what would change
//   pnpm --filter @fixxy/api db:backfill --stock=10 --apply    writes (stock=10 for products that have no stock field)
import { flagValue, hasFlag, openScriptContext, printBanner } from "./cli.js";
import { backfillProducts } from "./backfill-products.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const apply = hasFlag(args, "apply");
  const stock = Number(flagValue(args, "stock") ?? "0");
  const ctx = await openScriptContext();
  try {
    printBanner("backfill", ctx, apply);
    console.log(`  stock for products without one: ${stock}`);
    const result = await backfillProducts(ctx.db, { apply, stock });
    for (const c of result.changes) console.log(`  ${apply ? "updated" : "would update"} ${c.id} (${c.name}): ${Object.keys(c.patch).join(", ")}`);
    console.log(
      apply
        ? `Done: ${result.changes.length} of ${result.total} products updated.`
        : `Dry run: ${result.changes.length} of ${result.total} products would be updated. Re-run with --apply to write.`,
    );
  } finally {
    await ctx.close();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

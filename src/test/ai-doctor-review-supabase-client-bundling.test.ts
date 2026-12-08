/**
 * ai-doctor-review must load supabase-js through an import the deploy bundler
 * can see.
 *
 * Live failure 2026-12-04 10:31 CT: a Pro grower's AI Doctor press logged
 * `ai-doctor-review status=unexpected stage=auth error=TypeError
 * spend_may_exist=no`. The handler loaded supabase-js with
 * `import(SUPABASE_JS_SPECIFIER)`, a computed specifier. Supabase serializes a
 * function's module graph into one eszip at deploy time and loads every module
 * from it; Deno leaves a computed dynamic import out of that graph, and
 * importing an npm package the graph never prepared throws
 * `TypeError: Loading unprepared module`. The fix loads a sibling module with a
 * string-literal import, and that module imports supabase-js statically.
 *
 * Why this reads source: what decides the bug is whether the specifier is a
 * string literal in the text Deno analyses. No runtime value vitest can import
 * carries that property, and vitest cannot load `npm:` specifiers. The test
 * parses the files with the TypeScript compiler, so comments and strings that
 * merely mention an import do not count.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const FUNCTION_DIR = resolve(__dirname, "../../supabase/functions/ai-doctor-review");

function parse(file: string): ts.SourceFile {
  const text = readFileSync(resolve(FUNCTION_DIR, file), "utf8");
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

type DynamicImport = { literal: string | null; text: string };

function dynamicImports(source: ts.SourceFile): DynamicImport[] {
  const found: DynamicImport[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0];
      const literal =
        arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))
          ? arg.text
          : null;
      found.push({ literal, text: node.getText(source) });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function staticImportSpecifiers(source: ts.SourceFile): string[] {
  const specifiers: string[] = [];
  for (const statement of source.statements) {
    if (
      (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      specifiers.push(statement.moduleSpecifier.text);
    }
  }
  return specifiers;
}

function exportsName(source: ts.SourceFile, name: string): boolean {
  return source.statements.some(
    (statement) =>
      ts.isExportDeclaration(statement) &&
      !statement.isTypeOnly &&
      statement.exportClause !== undefined &&
      ts.isNamedExports(statement.exportClause) &&
      statement.exportClause.elements.some((element) => element.name.text === name),
  );
}

describe("ai-doctor-review supabase-js bundling", () => {
  const index = parse("index.ts");
  const imports = dynamicImports(index);

  it("uses only string-literal specifiers for dynamic imports", () => {
    const computed = imports.filter((entry) => entry.literal === null).map((entry) => entry.text);
    expect(computed).toEqual([]);
  });

  it("loads the default client factory from a sibling module", () => {
    const literals = imports.map((entry) => entry.literal);
    expect(literals).toContain("./supabaseClientFactory.ts");
  });

  it("the sibling module imports supabase-js statically and re-exports createClient", () => {
    const factory = parse("supabaseClientFactory.ts");
    expect(staticImportSpecifiers(factory)).toContain("npm:@supabase/supabase-js@2");
    expect(exportsName(factory, "createClient")).toBe(true);
    expect(dynamicImports(factory)).toEqual([]);
  });
});

import path from "node:path";
import type { Rule } from "eslint";

const AREAS = ["apps", "packages", "services", "plugins"];

/** Returns e.g. "services/game" for any file inside that package. */
function packageOf(file: string, root: string): string | undefined {
  const [area, name] = path.relative(root, file).split(path.sep);
  return area && name && AREAS.includes(area) ? `${area}/${name}` : undefined;
}

/**
 * Keeps features separable (G3): packages are never reached through relative paths,
 * and plugins may use no RollWise package except the plugin API.
 * pnpm already blocks packages that are not declared in package.json.
 */
export const boundaries: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      escape: "Do not reach outside '{{from}}' with a relative import.",
      service: "Services must not be imported. Use events or an internal call.",
      plugin: "Plugins may import only @rollwise/plugin-api.",
    },
  },
  create(context) {
    const from = packageOf(context.filename, context.cwd);
    if (!from) return {};

    function check(node: Rule.Node, source: unknown) {
      if (typeof source !== "string" || !from) return;
      if (source.startsWith(".")) {
        const target = path.resolve(path.dirname(context.filename), source);
        if (packageOf(target, context.cwd) !== from) {
          context.report({ node, messageId: "escape", data: { from } });
        }
        return;
      }
      if (/^@rollwise\/(gateway|identity|rooms|assets|game)(\/|$)/.test(source)) {
        context.report({ node, messageId: "service" });
      } else if (
        from.startsWith("plugins/") &&
        source.startsWith("@rollwise/") &&
        !/^@rollwise\/plugin-api(\/|$)/.test(source)
      ) {
        context.report({ node, messageId: "plugin" });
      }
    }

    return {
      ImportDeclaration: (node) => {
        check(node, node.source.value);
      },
      ExportNamedDeclaration: (node) => {
        check(node, node.source?.value);
      },
      ExportAllDeclaration: (node) => {
        check(node, node.source.value);
      },
      ImportExpression: (node) => {
        check(node, node.source.type === "Literal" ? node.source.value : undefined);
      },
    };
  },
};

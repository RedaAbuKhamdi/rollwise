import type { Rule } from "eslint";

const TEXT_ATTRIBUTES = new Set(["alt", "aria-description", "aria-label", "placeholder", "title"]);

interface Literalish {
  type: string;
  value?: unknown;
  operator?: string;
  quasis?: { value: { raw: string } }[];
  expression?: Literalish;
  consequent?: Literalish;
  alternate?: Literalish;
  left?: Literalish;
  right?: Literalish;
}

/** True if the expression can directly produce text containing a letter. */
function hasText(node: Literalish | null | undefined): boolean {
  switch (node?.type) {
    case "JSXText":
    case "Literal":
      return typeof node.value === "string" && /\p{L}/u.test(node.value);
    case "TemplateLiteral":
      return node.quasis?.some((part) => /\p{L}/u.test(part.value.raw)) ?? false;
    case "JSXExpressionContainer":
      return hasText(node.expression);
    case "ConditionalExpression":
      return hasText(node.consequent) || hasText(node.alternate);
    case "LogicalExpression":
      // In `condition && text`, the condition itself is never shown as text.
      return (node.operator !== "&&" && hasText(node.left)) || hasText(node.right);
    case "BinaryExpression":
      return node.operator === "+" && (hasText(node.left) || hasText(node.right));
    default:
      return false;
  }
}

/** LANG-1: every text shown to people comes from a localization file. */
export const noHardcodedText: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: { text: "Put this text in a localization file and look it up by key." },
  },
  create(context) {
    const report = (node: unknown) => {
      context.report({ node: node as Rule.Node, messageId: "text" });
    };
    return {
      "JSXElement, JSXFragment"(node: unknown) {
        for (const child of (node as { children: Literalish[] }).children) {
          if (hasText(child)) report(child);
        }
      },
      JSXAttribute(node: unknown) {
        const { name, value } = node as { name: { name: unknown }; value: Literalish | null };
        if (typeof name.name === "string" && TEXT_ATTRIBUTES.has(name.name) && hasText(value)) {
          report(node);
        }
      },
    };
  },
};

/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */

/**
 * Page translators such as Google Translate replace text nodes with their
 * own elements. React still holds the originals, so when it later removes
 * one, or inserts a sibling before one, the browser throws `NotFoundError`
 * and the app crashes. The fix is to render text that can change, or that
 * sits beside siblings that can change, inside an element (`TextWrap`).
 *
 * This rule is deliberately strict, for a component library: it can't see
 * types, so a child expression is assumed to be text (`children`, a
 * ReactNode prop, a formatted string) unless it is JSX, or a local constant
 * or function that evaluates to JSX. It reports:
 *
 * - such an expression, or non-whitespace literal text, after a sibling
 *   that can be inserted or removed (an expression or a component element);
 * - such an expression rendered conditionally, even as the only child;
 * - a component that returns such an expression as its whole output, which
 *   moves the problem to every caller.
 *
 * Component elements (`<Foo />`) are trusted: the third check keeps each
 * component responsible for its own text.
 */

const isWhitespaceText = (node) =>
  node.type === "JSXText" && node.value.trim() === "";

const isEmptyChild = (node) =>
  isWhitespaceText(node) ||
  (node.type === "JSXExpressionContainer" &&
    node.expression.type === "JSXEmptyExpression");

const isNothing = (node) =>
  (node.type === "Literal" &&
    (node.value === null ||
      typeof node.value === "boolean" ||
      (typeof node.value === "string" && node.value.trim() === ""))) ||
  (node.type === "Identifier" && node.name === "undefined");

const isComponentName = (name) => /^[A-Z]/.test(name);

const isFunction = (node) =>
  node.type === "ArrowFunctionExpression" ||
  node.type === "FunctionExpression" ||
  node.type === "FunctionDeclaration";

/**
 * The expressions a function returns.
 */
const returnedExpressions = (fn) => {
  if (fn.body.type !== "BlockStatement") {
    return [fn.body];
  }
  const found = [];
  const visit = (node) => {
    if (!node || typeof node.type !== "string") {
      return;
    }
    if (node.type === "ReturnStatement") {
      found.push(node.argument);
      return;
    }
    if (node !== fn.body && isFunction(node)) {
      return;
    }
    for (const key of Object.keys(node)) {
      if (key === "parent") {
        continue;
      }
      const value = node[key];
      if (Array.isArray(value)) {
        value.forEach(visit);
      } else if (value && typeof value.type === "string") {
        visit(value);
      }
    }
  };
  visit(fn.body);
  return found;
};

/**
 * The name of the component a function defines, if it looks like one.
 */
const componentName = (fn) => {
  if (fn.id) {
    return isComponentName(fn.id.name) ? fn.id.name : undefined;
  }
  let parent = fn.parent;
  // forwardRef(function …) / memo(() => …)
  while (parent && parent.type === "CallExpression") {
    parent = parent.parent;
  }
  if (
    parent &&
    parent.type === "VariableDeclarator" &&
    parent.id.type === "Identifier" &&
    isComponentName(parent.id.name)
  ) {
    return parent.id.name;
  }
  return undefined;
};

/** @type {import("eslint").Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Wrap text that can change, or sits beside changing siblings, so page translators can't crash React",
    },
    schema: [],
    messages: {
      sibling:
        "Text after a sibling that can change: wrap it in <TextWrap> so a page translator can't crash React.",
      conditional:
        "Conditionally rendered text: wrap it in <TextWrap> inside the condition so a page translator can't crash React.",
      returned:
        "Component returns what may be bare text: wrap it in <TextWrap> so its callers' siblings can't crash React under a page translator.",
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;

    /**
     * The local definition an identifier refers to: a const's initialiser
     * or a function declaration.
     */
    const resolve = (identifier) => {
      let scope = sourceCode.getScope(identifier);
      while (scope) {
        const variable = scope.set.get(identifier.name);
        if (variable) {
          if (variable.defs.length !== 1) {
            return undefined;
          }
          const def = variable.defs[0];
          if (def.node.type === "FunctionDeclaration") {
            return def.node;
          }
          if (
            def.node.type === "VariableDeclarator" &&
            def.parent?.kind === "const" &&
            def.node.id.type === "Identifier"
          ) {
            return def.node.init ?? undefined;
          }
          return undefined;
        }
        scope = scope.upper;
      }
      return undefined;
    };

    /**
     * Whether an expression may render a text node at the top level.
     * `seen` stops cycles through local definitions.
     */
    const mayBeText = (node, seen = new Set()) => {
      if (seen.has(node)) {
        return true;
      }
      seen.add(node);
      switch (node.type) {
        case "JSXElement":
          return false;
        case "JSXFragment":
          return node.children.some(
            (child) =>
              (child.type === "JSXText" && !isWhitespaceText(child)) ||
              (child.type === "JSXExpressionContainer" &&
                child.expression.type !== "JSXEmptyExpression" &&
                mayBeText(child.expression, seen)),
          );
        case "ConditionalExpression":
          return (
            mayBeText(node.consequent, seen) || mayBeText(node.alternate, seen)
          );
        case "LogicalExpression":
          return node.operator === "&&"
            ? mayBeText(node.right, seen)
            : mayBeText(node.left, seen) || mayBeText(node.right, seen);
        case "Identifier": {
          if (isNothing(node)) {
            return false;
          }
          const definition = resolve(node);
          return definition && !isFunction(definition)
            ? mayBeText(definition, seen)
            : true;
        }
        case "CallExpression": {
          const callee = node.callee;
          const calleeName =
            callee.type === "Identifier"
              ? callee.name
              : callee.type === "MemberExpression" &&
                  callee.property.type === "Identifier"
                ? callee.property.name
                : undefined;
          if (calleeName === "cloneElement") {
            return false;
          }
          // `items.map((item) => <Item key=… />)` renders keyed elements.
          const callback = node.arguments[0];
          if (
            calleeName === "map" &&
            callee.type === "MemberExpression" &&
            callback &&
            isFunction(callback)
          ) {
            return returnsText(callback, seen);
          }
          // A local function that returns JSX.
          if (callee.type === "Identifier") {
            const definition = resolve(callee);
            if (definition && isFunction(definition)) {
              return returnsText(definition, seen);
            }
          }
          return true;
        }
        default:
          return !isNothing(node);
      }
    };

    const returnsText = (fn, seen) => {
      const returned = returnedExpressions(fn);
      return (
        returned.length === 0 ||
        returned.some((value) => !value || mayBeText(value, seen))
      );
    };

    /**
     * Whether a sibling can be inserted or removed after mount. Host
     * elements and literal text stay put; expressions can come and go, and
     * a component can change what it renders.
     */
    const canChange = (sibling) =>
      !isEmptyChild(sibling) &&
      sibling.type !== "JSXText" &&
      !(
        sibling.type === "JSXElement" &&
        sibling.openingElement.name.type === "JSXIdentifier" &&
        !isComponentName(sibling.openingElement.name.name)
      );

    const checkChild = (child, siblings) => {
      // React inserts a node before its next sibling, so only a sibling
      // earlier than the text can use the text as a reference. A later one
      // is appended or inserted before something else.
      const hasSiblings = siblings
        .slice(0, siblings.indexOf(child))
        .some(canChange);
      if (child.type === "JSXText") {
        if (!isWhitespaceText(child) && hasSiblings) {
          context.report({ node: child, messageId: "sibling" });
        }
        return;
      }
      if (child.type !== "JSXExpressionContainer") {
        return;
      }
      const expression = child.expression;
      if (expression.type === "JSXEmptyExpression") {
        return;
      }
      const isConditional =
        expression.type === "ConditionalExpression" ||
        (expression.type === "LogicalExpression" &&
          expression.operator === "&&");
      if (isConditional && mayBeText(expression)) {
        context.report({ node: child, messageId: "conditional" });
      } else if (hasSiblings && mayBeText(expression)) {
        context.report({ node: child, messageId: "sibling" });
      }
    };

    const checkChildren = (node) => {
      for (const child of node.children) {
        checkChild(child, node.children);
      }
    };

    // A fragment around one text-like child returns that child as is.
    const isSingleTextChild = (fragment) => {
      const children = fragment.children.filter((c) => !isEmptyChild(c));
      return (
        children.length === 1 &&
        children[0].type === "JSXExpressionContainer" &&
        mayBeText(children[0].expression)
      );
    };

    const checkReturned = (fn, value) => {
      if (!value || !componentName(fn)) {
        return;
      }
      const returnsBareText =
        value.type === "JSXFragment"
          ? isSingleTextChild(value)
          : value.type !== "JSXElement" && mayBeText(value);
      if (returnsBareText) {
        context.report({ node: value, messageId: "returned" });
      }
    };

    const functionStack = [];
    const enterFunction = (fn) => {
      functionStack.push(fn);
      if (fn.type === "ArrowFunctionExpression" && fn.expression) {
        checkReturned(fn, fn.body);
      }
    };
    const exitFunction = () => functionStack.pop();

    return {
      JSXElement: checkChildren,
      JSXFragment: checkChildren,
      FunctionDeclaration: enterFunction,
      FunctionExpression: enterFunction,
      ArrowFunctionExpression: enterFunction,
      "FunctionDeclaration:exit": exitFunction,
      "FunctionExpression:exit": exitFunction,
      "ArrowFunctionExpression:exit": exitFunction,
      ReturnStatement(node) {
        const fn = functionStack[functionStack.length - 1];
        if (fn) {
          checkReturned(fn, node.argument);
        }
      },
    };
  },
};

export default {
  rules: { "translation-safe-text": rule },
};

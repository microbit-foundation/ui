/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
/// <reference types="vite/client" />
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Fragment, type ReactNode } from "react";
import { css } from "styled-system/css";
import { Code, Heading, Text, VStack } from "../src";

const meta = {
  title: "Foundations/Roles",
} satisfies Meta;
export default meta;

type Story = StoryObj<typeof meta>;

interface RoleValue {
  base: string;
  onDark?: string;
}
interface RoleValues {
  generatedAt: string;
  roles: string[];
  stacks: {
    id: string;
    label: string;
    values: Record<string, RoleValue>;
    unread: string[];
  }[];
  missing: string[];
}

// Each app's values come from its own preset stack, which Storybook can only
// load one of per run, so they are resolved ahead of time by
// apps/storybook/bin/role-values.mjs. The file holds private brand values and
// is gitignored; without it (CI, a fresh clone) the stories say how to make it.
const generated = Object.values(
  import.meta.glob<RoleValues>(
    "../../../apps/storybook/generated/role-values.json",
    { eager: true, import: "default" },
  ),
)[0];

type Rgba = [number, number, number, number];

const parse = (value: string): Rgba | undefined => {
  if (value === "transparent") return [0, 0, 0, 0];
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (hex) {
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    return [0, 2, 4]
      .map((i) => parseInt(full.slice(i, i + 2), 16))
      .concat(1) as Rgba;
  }
  const fn = value.match(/^rgba?\(([^)]+)\)$/)?.[1];
  if (fn) {
    const [r, g, b, a = 1] = fn.split(",").map((n) => Number(n.trim()));
    return [r, g, b, a];
  }
  return undefined;
};

const over = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [
  r * a + br * (1 - a),
  g * a + bg * (1 - a),
  b * a + bb * (1 - a),
  1,
];

const luminance = ([r, g, b]: Rgba) => {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

const contrast = (fg: string, bg: string): number | undefined => {
  const b = parse(bg);
  const f = parse(fg);
  if (!b || !f) return undefined;
  const opaqueBg = over(b, [255, 255, 255, 1]);
  const [l1, l2] = [luminance(over(f, opaqueBg)), luminance(opaqueBg)].sort(
    (x, y) => y - x,
  );
  return (l1 + 0.05) / (l2 + 0.05);
};

const ratio = (n: number | undefined) => (n ? `${n.toFixed(2)}:1` : "–");

// Roles that carry text in a known colour, so the number that matters is
// that text against them, not the role against the page.
const textOn: Record<string, string> = {
  "surface.info": "fg.onEmphasis",
  "surface.success": "fg.onEmphasis",
  "surface.warning": "fg.onEmphasis",
  "surface.danger": "fg.onEmphasis",
  "surface.inverse": "fg.onInverse",
  "button.primary.bg": "fg.onEmphasis",
  "button.primary.bgHover": "fg.onEmphasis",
  "button.primary.bgActive": "fg.onEmphasis",
};

const swatch = css({
  width: "100%",
  height: "8",
  borderRadius: "sm",
  // A hairline so near-white values read against the page.
  boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.12)",
});

const darkTile = css({
  bg: "black",
  p: "1",
  borderRadius: "sm",
});

const mono = css({ fontFamily: "mono", fontSize: "xs" });

const Cell = ({
  role,
  stack,
  library,
}: {
  role: string;
  stack: RoleValues["stacks"][number];
  library: RoleValues["stacks"][number];
}) => {
  const value = stack.values[role];
  if (!value) return <td>missing</td>;
  const libraryValue = library.values[role];
  const own =
    stack !== library &&
    (value.base !== libraryValue?.base ||
      value.onDark !== libraryValue?.onDark);
  const canvas = stack.values["surface.canvas"]?.base ?? "#ffffff";
  const textRole = textOn[role];
  const text = textRole ? stack.values[textRole]?.base : undefined;
  return (
    <td
      className={css({
        verticalAlign: "top",
        p: "2",
        minW: "8.5rem",
        borderBottom: "1px solid",
        borderColor: "border.default",
        bg: own ? "surface.highlight" : undefined,
      })}
    >
      <VStack alignItems="stretch" gap="1">
        <div className={swatch} style={{ background: value.base }} />
        <span className={mono}>{value.base}</span>
        {role !== "surface.canvas" && (
          <span className={mono}>
            {ratio(contrast(value.base, canvas))} on page
          </span>
        )}
        {text && (
          <span className={mono}>
            {ratio(contrast(text, value.base))} text on it
          </span>
        )}
        {value.onDark && (
          <>
            <div className={darkTile}>
              <div className={swatch} style={{ background: value.onDark }} />
            </div>
            <span className={mono}>on dark: {value.onDark}</span>
          </>
        )}
        {own && (
          <span className={css({ fontSize: "xs", fontWeight: "semibold" })}>
            App&rsquo;s own
          </span>
        )}
      </VStack>
    </td>
  );
};

const RoleTable = ({
  caption,
  rows,
  data,
}: {
  caption: string;
  rows: { role: string; label?: string }[];
  data: RoleValues;
}) => {
  const library = data.stacks[0];
  return (
    // Wide by nature; the region scrolls rather than squashing the swatches.
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className={css({
        overflowX: "auto",
        _focusVisible: { focusRing: "outline" },
      })}
    >
      <table
        className={css({ borderCollapse: "collapse", textAlign: "start" })}
      >
        <caption
          className={css({
            textAlign: "start",
            fontWeight: "semibold",
            fontSize: "lg",
            pb: "2",
          })}
        >
          {caption}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={css({ textAlign: "start", p: "2" })}>
              Role
            </th>
            {data.stacks.map((s) => (
              <th
                key={s.id}
                scope="col"
                className={css({ textAlign: "start", p: "2" })}
              >
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ role, label }) => (
            <tr key={role}>
              <th
                scope="row"
                className={css({
                  textAlign: "start",
                  verticalAlign: "top",
                  p: "2",
                  fontWeight: "normal",
                  borderBottom: "1px solid",
                  borderColor: "border.default",
                })}
              >
                <VStack alignItems="start" gap="1">
                  {label && <span>{label}</span>}
                  <span className={mono}>{role}</span>
                </VStack>
              </th>
              {data.stacks.map((s) => (
                <Cell key={s.id} role={role} stack={s} library={library} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const Provenance = ({ data }: { data: RoleValues }) => (
  <VStack alignItems="stretch" gap="1">
    <Text css={{ color: "fg.muted", fontSize: "sm" }}>
      Resolved{" "}
      {new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(data.generatedAt))}{" "}
      from the sibling checkouts, as they stood then. Shaded cells are where an
      app differs from the library default.
      {data.missing.length > 0 &&
        ` Not checked out, so not shown: ${data.missing.join(", ")}.`}
    </Text>
    {data.stacks
      .filter((s) => s.unread.length)
      .map((s) => (
        <Text key={s.id} css={{ color: "fg.danger", fontSize: "sm" }}>
          {s.label} overrides names the library doesn&rsquo;t read (
          {s.unread.join(", ")}), so its column shows library defaults where it
          meant its own. Check its checkout is on a branch that uses the role
          names, and regenerate.
        </Text>
      ))}
  </VStack>
);

const NotGenerated = () => (
  <VStack alignItems="start" gap="2">
    <Text>
      The app-by-app values aren&rsquo;t generated in this checkout. Run, with
      the app repos checked out beside this one:
    </Text>
    <Code>npm run roles -w @microbit/ui-storybook</Code>
  </VStack>
);

const Page = ({ children }: { children: (data: RoleValues) => ReactNode }) =>
  generated ? (
    <VStack alignItems="stretch" gap="6">
      <Provenance data={generated} />
      {children(generated)}
    </VStack>
  ) : (
    <NotGenerated />
  );

// The roles an app's look turns on: what a brand conversation needs to
// settle, app by app.
const decisions: { role: string; label: string }[] = [
  { role: "fg.default", label: "Body text" },
  { role: "fg.muted", label: "Secondary text" },
  { role: "fg.link", label: "Links" },
  { role: "fg.accent", label: "Accent headings" },
  { role: "button.primary.bg", label: "Primary button" },
  { role: "button.primary.bgHover", label: "Primary button, hovered" },
  { role: "button.secondary.fg", label: "Secondary button text" },
  { role: "button.secondary.border", label: "Secondary button border" },
  { role: "fill.accent", label: "Checked controls, sliders, progress" },
  { role: "focusBorder", label: "Focused field border" },
  { role: "focusRing", label: "Focus ring" },
  { role: "surface.canvas", label: "Page background" },
  { role: "surface.statusBar", label: "App bar and phone status bar" },
  { role: "surface.info", label: "Info toast" },
  { role: "surface.success", label: "Success toast" },
  { role: "surface.warning", label: "Warning toast" },
  { role: "surface.danger", label: "Error toast" },
  { role: "languageDialog.fg", label: "Language names (language dialog)" },
  { role: "border.default", label: "Dividers and card edges" },
  { role: "border.control", label: "Input borders" },
];

export const AppDecisions: Story = {
  render: () => (
    <Page>
      {(data) => (
        <RoleTable
          caption="The decisions each app makes"
          rows={decisions.filter(({ role }) => data.roles.includes(role))}
          data={data}
        />
      )}
    </Page>
  ),
};

const groups: { caption: string; test: (role: string) => boolean }[] = [
  { caption: "fg — text and icons", test: (r) => r.startsWith("fg.") },
  {
    caption: "surface — container backgrounds and their state fills",
    test: (r) => r.startsWith("surface."),
  },
  {
    caption: "fill — controls sitting on a surface",
    test: (r) => r.startsWith("fill."),
  },
  { caption: "border", test: (r) => r.startsWith("border.") },
  {
    caption: "Component groups and focus",
    test: (r) => !/^(fg|surface|fill|border)\./.test(r),
  },
];

export const AllRoles: Story = {
  render: () => (
    <Page>
      {(data) => (
        <>
          <Heading as="h2" size="md">
            Every role, by group
          </Heading>
          {groups.map(({ caption, test }) => (
            <Fragment key={caption}>
              <RoleTable
                caption={caption}
                rows={data.roles.filter(test).map((role) => ({ role }))}
                data={data}
              />
            </Fragment>
          ))}
        </>
      )}
    </Page>
  ),
};

/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { Box, Button, Stack, Text } from "@microbit/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { TranslationOfferDialog, TranslationOfferDialogProps } from "../src";

let faking = false;

const fakeTranslation = () => {
  faking = true;
  document.documentElement.classList.add("translated-ltr");
  document.documentElement.lang = "de";
};

/**
 * Only undoes the button's changes, so it can't undo Google's.
 */
const endFakeTranslation = () => {
  if (faking) {
    faking = false;
    document.documentElement.classList.remove("translated-ltr");
    document.documentElement.lang = "en";
  }
};

/**
 * German is the one language offered besides English: easy for English
 * speakers to follow once translated.
 *
 * Translate the page into German in Chrome to see the dialog as users do.
 * The button shows it untranslated, by marking `<html>` as Google does for
 * German. Don't use both at once: both write `<html lang>`.
 *
 * Switching only records the new language. An app would save it and
 * reload, so the page loads in that language and Google has nothing to
 * translate.
 */
const Harness = (
  props: Omit<
    TranslationOfferDialogProps,
    "currentLanguageId" | "onSwitchLanguage"
  >,
) => {
  const [languageId, setLanguageId] = useState("en");
  // Remounts the dialog, so it opens again after "Not now".
  const [showCount, setShowCount] = useState(0);
  useEffect(() => endFakeTranslation, []);
  return (
    <Box height="100vh" p={4}>
      <Stack gap={4} alignItems="flex-start">
        <Text>
          Translate this page into German with Google Translate to see the
          dialog open by itself. Reload to see it again.
        </Text>
        <Text>{`Current language: ${languageId}`}</Text>
        <Button
          onPress={() => {
            fakeTranslation();
            // Back to English, in case the last press switched to German.
            setLanguageId("en");
            setShowCount((count) => count + 1);
          }}
        >
          Show the dialog in English
        </Button>
      </Stack>
      <TranslationOfferDialog
        key={showCount}
        currentLanguageId={languageId}
        onSwitchLanguage={setLanguageId}
        {...props}
      />
    </Box>
  );
};

const meta = {
  title: "Patterns/TranslationOfferDialog",
  component: Harness,
} satisfies Meta<typeof Harness>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { languageIds: ["en", "de"] },
};

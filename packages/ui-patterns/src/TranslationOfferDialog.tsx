/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import {
  Button,
  HStack,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  TextWrap,
} from "@microbit/ui";
import { useState, useSyncExternalStore } from "react";
import { preventTranslationInTab } from "./document-language";
import { KnownLanguageId, languageFromId } from "./languages";
import { matchLanguage } from "./match-language";

const readTranslatorLanguage = (): string | undefined => {
  const root = document.documentElement;
  const translated =
    root.classList.contains("translated-ltr") ||
    root.classList.contains("translated-rtl");
  return translated && root.lang ? root.lang : undefined;
};

const subscribeToDocumentElement = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "lang"],
  });
  return () => observer.disconnect();
};

/**
 * The language Google Translate is translating the page into, or `undefined`
 * when it isn't.
 *
 * Google Translate adds a `translated-ltr` or `translated-rtl` class to
 * `<html>` and sets its `lang` to the target language. Other translators
 * aren't detected.
 */
export const useTranslatorLanguage = (): string | undefined =>
  useSyncExternalStore(
    subscribeToDocumentElement,
    readTranslatorLanguage,
    () => undefined,
  );

export interface TranslationOfferDialogProps {
  /**
   * Languages the app has its own translation for, to offer instead of the
   * page translator's.
   */
  languageIds: readonly KnownLanguageId[];
  /**
   * The app's current language. Nothing is offered when the translator's
   * language matches it.
   */
  currentLanguageId: string;
  /**
   * Switches the app to the language, typically saving the setting and
   * reloading the page. A page that loads in the user's language leaves
   * the translator nothing to do.
   */
  onSwitchLanguage: (languageId: KnownLanguageId) => void;
}

/**
 * Offers the app's own translation to a user who is reading it through
 * Google Translate, when the app has one for their language.
 *
 * The text is English rather than a translated message: the user only sees
 * it while Google Translate is translating the page, so it's translated
 * for them. The language's English name is part of each sentence, so
 * Google translates it in context.
 */
export const TranslationOfferDialog = ({
  languageIds,
  currentLanguageId,
  onSwitchLanguage,
}: TranslationOfferDialogProps) => {
  const target = useTranslatorLanguage();
  const offered = target ? matchLanguage(target, languageIds) : undefined;
  const [dismissedId, setDismissedId] = useState<KnownLanguageId>();
  if (!offered || offered === currentLanguageId) {
    return null;
  }
  const isOpen = offered !== dismissedId;
  const languageName = languageFromId(offered).enName;
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setDismissedId(offered)}
      size="md"
      isCentered
    >
      <ModalHeader css={{ fontWeight: "bold", lineHeight: 1.2 }}>
        <TextWrap>{`This app is available in ${languageName}`}</TextWrap>
      </ModalHeader>
      <ModalBody>
        <TextWrap>
          {`You're using Google Translate. Would you like to switch to our own ${languageName} translation?`}
        </TextWrap>
      </ModalBody>
      <ModalFooter>
        <HStack gap={3}>
          <Button onPress={() => setDismissedId(offered)}>
            <TextWrap>Not now</TextWrap>
          </Button>
          <Button
            variant="primary"
            onPress={() => {
              preventTranslationInTab(offered);
              onSwitchLanguage(offered);
            }}
          >
            <TextWrap>{`Switch to ${languageName}`}</TextWrap>
          </Button>
        </HStack>
      </ModalFooter>
    </Modal>
  );
};

"use client";

import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";

import { NotificationBell, type OfficeBellPart } from "./NotificationBell";

interface Texts {
  locale: string;
  messages: AbstractIntlMessages;
}

/** The one bell, inside Office's part of the top bar: it brings Translate's texts with it. */
export function OfficeScreenBell({ office, texts }: { office?: OfficeBellPart; texts: Texts }) {
  return (
    <NextIntlClientProvider locale={texts.locale} messages={texts.messages}>
      <NotificationBell office={office} />
    </NextIntlClientProvider>
  );
}

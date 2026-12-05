/**
 * Spread onto every input of the calculator: nothing typed here is a login, an address or a card,
 * so neither the browser nor a password manager has anything useful to offer.
 *
 * `autoComplete="off"` alone is not enough. Password managers ignore it on purpose and open their
 * pop-up over any text field, so each of the common ones is also told in its own way to skip the field.
 */
export const NO_AUTOFILL = {
  autoComplete: "off",
  /** 1Password */
  "data-1p-ignore": "true",
  /** LastPass */
  "data-lpignore": "true",
  /** Bitwarden */
  "data-bwignore": "true",
  /** Dashlane: "this is not a login or identity form" */
  "data-form-type": "other",
} as const;

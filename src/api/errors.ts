export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 0,
    public details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
type Text = [da: string, en: string];
const MESSAGES: Record<string, Text> = {
  INVALID_CREDENTIALS: ['Tjek din e-mail og adgangskode.', 'Check your email and password.'],
  EMAIL_NOT_VERIFIED: ['Bekræft din e-mail først.', 'Verify your email first.'],
  ACCOUNT_BLOCKED: ['Din konto er blokeret. Kontakt support.', 'Your account is blocked. Contact support.'],
  WRONG_PORTAL: ['Brug login til administratorer på nettet.', 'Use the admin login on the web.'],
  WEAK_PASSWORD: [
    'Vælg en mindre almindelig adgangskode uden dit e-mailnavn.',
    'Choose a less common password without your email name.',
  ],
  TOKEN_INVALID: ['Linket er udløbet eller brugt. Bed om et nyt.', 'The link has expired or was used. Request a new one.'],
  EMAIL_UNCHANGED: ['Det er allerede din e-mail.', 'This is already your email.'],
  EMAIL_IN_USE: ['Denne e-mail kan ikke bruges.', 'This email can’t be used.'],
  PASSWORD_REQUIRED: [
    'Du har ikke valgt en adgangskode endnu. Vælg “Glemt adgangskode?” ved login, og vælg en først.',
    'You haven’t chosen a password yet. Use “Forgot your password?” at sign-in and choose one first.',
  ],
  ADMIN_ACCOUNT: ['E-mailen på en admin-konto kan ikke ændres her.', 'The email of an admin account can’t be changed here.'],
  APPLE_SIGNIN_FAILED: ['Login med Apple mislykkedes. Prøv igen.', 'Apple sign-in failed. Try again.'],
  OTP_INVALID: ['Koden er forkert. Prøv igen.', 'That code is incorrect. Try again.'],
  OTP_EXPIRED: ['Koden er udløbet. Bed om en ny.', 'Code expired. Request another one.'],
  PHONE_INVALID: ['Indtast et gyldigt dansk mobilnummer.', 'Enter a valid Danish mobile number.'],
  PHONE_IN_USE: ['Nummeret bruges af en anden konto.', 'This number belongs to another account.'],
  SMS_UNAVAILABLE: ['Vi kan ikke sende SMS lige nu. Prøv igen om lidt.', 'We can’t send texts right now. Try again shortly.'],
  SESSION_INVALID: ['Log ind igen for at fortsætte.', 'Sign in again to continue.'],
  UNAUTHORIZED: ['Log ind igen for at fortsætte.', 'Sign in again to continue.'],
  GUEST_EXPIRED: ['Bekræft dit mobilnummer igen for at bestille.', 'Verify your phone number again to order.'],
  PHONE_NOT_VERIFIED: ['Bekræft dit telefonnummer først.', 'Verify your phone number first.'],
  CONTACT_REQUIRED: ['Skriv dit navn.', 'Enter your name.'],
  PRICE_CHANGED: [
    'Priserne er ændret. Tjek den nye total, og bestil igen.',
    'Prices changed. Check the new total and order again.',
  ],
  CHECKOUT_INVALID: ['Noget i kurven kan ikke bestilles. Tjek kurven.', 'Something in your cart can’t be ordered. Check it.'],
  CART_EMPTY: ['Kurven er tom.', 'Your cart is empty.'],
  CART_EXPIRED: ['Kurven er udløbet. Tilføj varerne igen.', 'Your cart expired. Add the items again.'],
  CART_RESTAURANT_LIMIT: ['Du kan højst bestille fra {max} restauranter ad gangen.', 'You can order from at most {max} restaurants at a time.'],
  CART_LINE_LIMIT: ['Kurven er fuld.', 'Your cart is full.'],
  CART_QTY_LIMIT: ['Du kan højst bestille {max} af den samme vare.', 'You can order at most {max} of the same item.'],
  ITEM_NOT_FOUND: ['Varen findes ikke længere på menuen.', 'This item is no longer on the menu.'],
  ITEM_UNAVAILABLE: ['Varen kan ikke bestilles lige nu.', 'This item can’t be ordered right now.'],
  MODIFIER_RULE_VIOLATION: ['Valgene passer ikke til varen.', 'The options don’t fit this item.'],
  COMBO_NOT_FOUND: ['Menuen kan ikke bestilles længere.', 'This meal deal can no longer be ordered.'],
  COMBO_CHOICE_INVALID: ['Valgene passer ikke til menuen.', 'The choices don’t fit the meal deal.'],
  SLOT_UNAVAILABLE: ['Tidspunktet kan ikke længere vælges.', 'That time can no longer be chosen.'],
  COD_LIMIT_REACHED: [
    'Du har for mange åbne ordrer, der betales ved levering.',
    'You have too many open pay-on-delivery orders.',
  ],
  CUSTOMER_BLOCKED: ['Vi kan ikke tage imod ordrer fra denne konto.', 'We can’t take orders from this account.'],
  ONLINE_PAYMENT_UNAVAILABLE: [
    'Online betaling er ikke tilgængelig. Vælg en anden betaling.',
    'Online payment isn’t available. Choose another method.',
  ],
  PAYMENT_PROVIDER_ERROR: [
    'Betalingsudbyderen svarer ikke. Prøv igen, eller vælg en anden betaling.',
    'The payment provider isn’t responding. Try again or choose another method.',
  ],
  MAINTENANCE: ['Vi tager ikke imod nye ordrer lige nu. Prøv igen om lidt.', 'We’re not taking new orders right now. Try again shortly.'],
  COUPON_NOT_FOUND: ['Koden findes ikke hos denne restaurant.', 'This restaurant has no such code.'],
  COUPON_INACTIVE: ['Koden er ikke aktiv.', 'The code isn’t active.'],
  COUPON_EXPIRED: ['Koden er udløbet.', 'The code has expired.'],
  COUPON_NOT_STARTED: ['Koden gælder ikke endnu.', 'The code isn’t valid yet.'],
  COUPON_MIN_ORDER_NOT_MET: ['Ordren er for lille til koden.', 'The order is too small for this code.'],
  COUPON_USAGE_LIMIT_REACHED: ['Koden er brugt op.', 'The code has been used up.'],
  COUPON_CUSTOMER_LIMIT_REACHED: ['Du har allerede brugt koden.', 'You’ve already used this code.'],
  COUPON_NOT_ELIGIBLE: ['Koden gælder ikke for din ordre.', 'The code doesn’t apply to your order.'],
  COUPON_NOT_FOR_OFFERS: [
    'Koden gælder ikke for retter på tilbud, og der er for lidt andet i ordren.',
    'The code doesn’t apply to dishes on offer, and there is too little else in the order.',
  ],
  COUPON_FULFILMENT_NOT_ALLOWED: ['Koden gælder ikke for denne leveringsform.', 'The code doesn’t apply to this fulfilment method.'],
  PHOTO_NOT_USABLE: ['Billedet kunne ikke sendes. Fjern det, og prøv igen.', 'The photo couldn’t be sent. Remove it and try again.'],
  FILE_TOO_LARGE: ['Billedet er for stort (højst 10 MB).', 'The photo is too large (at most 10 MB).'],
  UNSUPPORTED_FORMAT: ['Brug et JPEG-, PNG-, WebP- eller HEIC-billede.', 'Use a JPEG, PNG, WebP or HEIC photo.'],
  AGE_CONFIRMATION_REQUIRED: [
    'Bekræft, at du er gammel nok til varerne i kurven.',
    'Confirm that you’re old enough for the items in your cart.',
  ],
  AGE_RESTRICTED: ['Varen har en aldersgrænse og kan kun købes i restauranten.', 'This item has an age limit and can only be bought in the restaurant.'],
  ORDER_CHAT_CLOSED: ['Beskeder lukker 24 timer efter, at ordren er afsluttet.', 'Messages close 24 hours after the order has ended.'],
  GROUP_ORDER_NOT_FOUND: ['Fællesordren er bestilt eller afsluttet.', 'The group order has been placed or ended.'],
  GROUP_ORDER_LOCKED: ['Listen er lukket. Bed værten om at åbne den igen.', 'The list is closed. Ask the host to open it again.'],
  GROUP_ORDER_FULL: ['Der er ikke plads til flere i fællesordren.', 'The group order is full.'],
  GROUP_NAME_TAKEN: ['En anden bruger allerede det navn. Vælg et andet.', 'Someone else already uses that name. Choose another.'],
  GROUP_KEY_INVALID: ['Du er ikke længere med i fællesordren. Vær med igen.', 'You’re no longer in the group order. Join again.'],
  GROUP_WRONG_RESTAURANT: ['Varen hører til en anden restaurant.', 'This item belongs to another restaurant.'],
  DELIVERY_PIN_INVALID: [
    'Koden passer ikke til ordren. Forsøg tilbage: {attemptsLeft}.',
    'The code doesn’t match the order. Tries left: {attemptsLeft}.',
  ],
  DELIVERY_PIN_LOCKED: [
    'Koden er skrevet forkert for mange gange. Vælg, hvordan maden blev afleveret.',
    'The code was wrong too many times. Choose how the food was handed over.',
  ],
  ID_CHECK_REQUIRED: ['Se gyldigt ID, og sæt kryds, før du afslutter.', 'Check valid ID and tick the box before you finish.'],
  COMPLAINT_ALREADY_OPEN: ['Du har allerede en åben sag om ordren.', 'You already have an open case about this order.'],
  COMPLAINT_WINDOW_CLOSED: ['Det er for længe siden til at rapportere ordren.', 'This order is too old to report.'],
  ORDER_NOT_REPORTABLE: ['Denne ordre kan ikke rapporteres.', 'This order can’t be reported.'],
  REVIEW_EXISTS: ['Du har allerede anmeldt ordren.', 'You already reviewed this order.'],
  REVIEW_WINDOW_CLOSED: ['Det er for længe siden til at anmelde ordren.', 'This order is too old to review.'],
  REVIEW_NOT_ALLOWED: ['Ordren kan anmeldes, når den er gennemført.', 'You can review the order once it’s completed.'],
  INVALID_TRANSITION: ['Ordren er ændret imens. Vi har hentet den nyeste status.', 'The order changed meanwhile. We fetched the latest status.'],
  VERSION_CONFLICT: ['Opgaven er ændret imens. Prøv igen.', 'This changed meanwhile. Try again.'],
  ORDER_NOT_READY: ['Køkkenet har ikke meldt ordren klar endnu.', 'The kitchen hasn’t marked the order ready yet.'],
  ACTIVE_TASKS: ['Afslut dine aktive leveringer først.', 'Finish your active deliveries first.'],
  COLLECTION_REQUIRED: ['Angiv hvor meget kunden betalte.', 'Enter how much the customer paid.'],
  LIMIT_REACHED: ['Du kan højst gemme 10 adresser.', 'You can save at most 10 addresses.'],
  ADDRESS_NOT_FOUND: ['Vi kunne ikke finde en adresse her.', 'We couldn’t find an address here.'],
  ADDRESS_SERVICE_UNAVAILABLE: ['Adressesøgning svarer ikke lige nu.', 'Address search isn’t responding right now.'],
  REAUTH_FAILED: ['Adgangskoden eller koden er forkert.', 'The password or code is incorrect.'],
  EXPORT_IN_PROGRESS: ['Din fil er allerede på vej.', 'Your file is already being prepared.'],
  ACCOUNT_HAS_OPEN_ORDERS: ['Vent til dine ordrer er afsluttet.', 'Wait until your orders are finished.'],
  ACCOUNT_IS_OWNER: ['Du ejer en restaurant. Kontakt support.', 'You own a restaurant. Contact support.'],
  ACCOUNT_IS_ADMIN: ['Administratorkonti slettes af support.', 'Admin accounts are removed by support.'],
  LOCATION_DENIED: ['Giv adgang til placering i telefonens indstillinger.', 'Allow location access in your phone settings.'],
  LOCATION_FAILED: ['Placeringen kunne ikke findes. Skriv adressen.', 'We couldn’t find your location. Type the address.'],
  PUSH_DENIED: ['Giv adgang til beskeder i telefonens indstillinger.', 'Allow notifications in your phone settings.'],
  PUSH_UNAVAILABLE: ['Beskeder er ikke tilgængelige på denne enhed endnu.', 'Notifications aren’t available on this device yet.'],
  GOOGLE_FAILED: ['Login med Google mislykkedes. Prøv igen.', 'Google sign-in failed. Try again.'],
  NOT_FOUND: ['Det findes ikke længere.', 'It no longer exists.'],
  NETWORK: ['Ingen forbindelse til serveren. Prøv igen.', 'Could not reach the server. Try again.'],
  VALIDATION_FAILED: ['Tjek felterne og prøv igen.', 'Check the fields and try again.'],
  CONFIG: ['Serveren er ikke konfigureret.', 'Server not configured.'],
};
/** Something that never got an answer from the server; the same request may be sent again. */
export const isOffline = (error: unknown) => !(error instanceof ApiError);

export function message(error: unknown, t: (da: string, en: string) => string) {
  const e = error instanceof ApiError ? error : new ApiError('NETWORK');
  if (e.status === 429) return t('For mange forsøg. Prøv igen senere.', 'Too many attempts. Try again later.');
  const text = MESSAGES[e.code === 'ITEM_UNAVAILABLE' && e.details.reason === 'AGE_RESTRICTED' ? 'AGE_RESTRICTED' : e.code];
  if (text) return t(...text).replace(/\{(\w+)\}/g, (_, name: string) => String(e.details[name] ?? ''));
  if (e.status >= 500) return t('Tjenesten svarer ikke lige nu. Prøv igen om lidt.', 'The service isn’t responding. Try again shortly.');
  return t('Handlingen mislykkedes. Prøv igen.', 'Could not complete this action. Try again.');
}

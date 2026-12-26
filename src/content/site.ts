import type { Hours } from './types';

/** Editable brand configuration. Change business facts here; every page and the structured data follow. */
export const SITE = {
  name: 'Parisa International Supermarket',
  short: 'PARISA',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  phone: '(859) 268-7387',
  tel: '+18592687387',
  street: '2626 Richmond Rd',
  city: 'Lexington', region: 'KY', zip: '40509',
  timezone: 'America/New_York',
  maps: 'https://maps.app.goo.gl/7nsjt8NSevdDnd6s8?g_st=ic',
  directions: 'https://www.google.com/maps/dir/?api=1&destination=Parisa+International+Supermarket%2C+2626+Richmond+Rd%2C+Lexington%2C+KY+40509',
  facebook: 'https://www.facebook.com/parisainternationalmarket/',
  /** Sunday first. PROVISIONAL: public listings disagree about Sunday. Confirm with the store before launch. */
  hours: [['11:00', '19:00'], ['09:00', '20:00'], ['09:00', '20:00'], ['09:00', '20:00'], ['09:00', '20:00'], ['09:00', '20:00'], ['09:00', '20:00']] as Hours,
  /** While true the site is not indexed by search engines and shows the proposal note in the footer. */
  proposal: process.env.NEXT_PUBLIC_LIVE !== 'true',
};
export const address = `${SITE.street}, ${SITE.city}, ${SITE.region} ${SITE.zip}`;

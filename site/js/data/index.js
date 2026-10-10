// Country registry. To add a country, create a data file next to this one and list it here.
import nl from './nl.js';
import en from './en.js';
import de from './de.js';
import fr from './fr.js';
import fi from './fi.js';
import us from './us.js';

export const countries = [nl, en, de, fr, fi, us];
export const byId = Object.fromEntries(countries.map((c) => [c.id, c]));

export const ISCED = {
  0: 'Early childhood education',
  1: 'Primary education',
  2: 'Lower secondary education',
  3: 'Upper secondary education',
  4: 'Post-secondary non-tertiary',
  5: 'Short-cycle tertiary',
  6: 'Bachelor’s or equivalent',
  7: 'Master’s or equivalent',
  8: 'Doctoral or equivalent',
};

import { Speler } from '../../../models/domain/speler.model';
import { Voorstelling } from '../../../models/domain/voorstelling.model';

export function getBestaandeSpelers(
  voorstelling: Voorstelling,
  beschikbareSpelers: Speler[],
): Speler[] {
  const expandedSpelers = voorstelling.expand?.spelers;
  if (expandedSpelers?.length) {
    return expandedSpelers;
  }

  return (voorstelling.spelers ?? [])
    .map((id) =>
      beschikbareSpelers.find((speler) => speler.id === id),
    )
    .filter((speler): speler is Speler => !!speler);
}

export function appendSpelers(
  formData: FormData,
  selectedSpelers: Speler[],
): void {
  if (selectedSpelers.length === 0) {
    // An explicit empty value clears a multi-relation on update.
    formData.append('spelers', '');
    return;
  }

  selectedSpelers.forEach((speler) => {
    formData.append('spelers', speler.id);
  });
}

/**
 * Scrolls smoothly to an element by ID, accounting for sticky header offset.
 * If currently on another route, caller can navigate to /public#id first.
 */
export function scrollToSection(sectionId) {
  if (!sectionId) return;
  const cleanId = sectionId.replace(/^#/, '');
  const element = document.getElementById(cleanId);
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

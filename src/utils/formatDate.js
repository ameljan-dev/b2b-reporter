/**
 * Replaces all occurrences of '-' with '.' in the given date string.
 * @param {string} date - The date string in the format 'yyyy-mm-dd'.
 * @returns {string}
 */

export default function formatDate(date) {
  return date.replace(/-/g, '.');
}
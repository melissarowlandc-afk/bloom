export const STATUSES = ['reported', 'confirmed', 'planned', 'estimated', 'unknown'];

export function uncertainStatus(status) {
  return status === 'planned' || status === 'estimated' || status === 'unknown';
}

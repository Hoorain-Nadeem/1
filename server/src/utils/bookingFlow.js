export const STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

// Which status may follow which.
export const TRANSITIONS = {
  Requested: ['Accepted', 'Cancelled'],
  Accepted: ['On the way', 'Cancelled'],
  'On the way': ['In Progress', 'Cancelled'],
  'In Progress': ['Completed'],
  Completed: [],
  Cancelled: [],
};

// Which role may move a booking INTO a status, and from which statuses.
// Ownership (is this YOUR booking?) is checked separately.
export const ROLE_RULES = {
  Customer: { Cancelled: ['Requested', 'Accepted'] },
  Provider: {
    Accepted: ['Requested'],
    'On the way': ['Accepted'],
    'In Progress': ['On the way'],
    Completed: ['In Progress'],
    Cancelled: ['Requested', 'Accepted', 'On the way'],
  },
  Admin: { Cancelled: ['Requested', 'Accepted', 'On the way', 'In Progress'] },
};

export function canTransition(role, from, to) {
  if (!TRANSITIONS[from]?.includes(to)) return false;
  return Boolean(ROLE_RULES[role]?.[to]?.includes(from));
}

export const PAYABLE_STATUSES = ['Accepted', 'On the way', 'In Progress', 'Completed'];

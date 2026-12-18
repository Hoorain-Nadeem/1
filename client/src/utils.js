export const formatPKR = (n) => `PKR ${Number(n || 0).toLocaleString('en-PK')}`;

export const formatDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export const STEPS = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];

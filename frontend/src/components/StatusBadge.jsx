import React from 'react';

export function StatusBadge({ tone = 'neutral', children }) {
  return <span className={`status-pill ${tone}`}>{children}</span>;
}

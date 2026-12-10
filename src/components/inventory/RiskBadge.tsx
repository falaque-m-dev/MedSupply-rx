import React from 'react';
import { AlertTriangle, CheckCircle2, Eye } from 'lucide-react';
import { Badge } from '../ui/badge';

export const RiskBadge: React.FC<{ level: 'critical' | 'warning' | 'healthy' | string }> = ({ level }) => {
  if (level === 'critical')
    return (
      <Badge tone="critical">
        <AlertTriangle className="size-3" aria-hidden="true" />
        At Risk
      </Badge>
    );
  if (level === 'warning')
    return (
      <Badge tone="warning">
        <Eye className="size-3" aria-hidden="true" />
        Watch
      </Badge>
    );
  return (
    <Badge tone="success">
      <CheckCircle2 className="size-3" aria-hidden="true" />
      Healthy
    </Badge>
  );
};

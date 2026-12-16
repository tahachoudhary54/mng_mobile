import React from 'react';
import { AppText, EmptyState, ScreenContainer } from '../components';

export default function PlaceholderScreen({ route }) {
  const title = route?.name || 'Coming Soon';

  return (
    <ScreenContainer>
      <AppText size="xl" weight="bold" color="navy">
        {title}
      </AppText>
      <EmptyState
        title={`${title} Module`}
        description="This section will be implemented in an upcoming phase."
      />
    </ScreenContainer>
  );
}

